import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AlertSettings,
  BLUEPRINT_LIMITS,
  ChoreItem,
  CompletionRecord,
  HouseholdInfo,
  RoomId,
  RoomOccupancyState,
  Roommate,
} from '../types/chore';
import {
  createInitialChores,
  INITIAL_MEMBERS,
  INITIAL_OCCUPANCY,
} from '../data/seedData';

function toIso(value: unknown, fallback: string = new Date().toISOString()): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.length > 0) return value;
  return fallback;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || `id-${Date.now()}`;
}

export async function ensureUserHousehold(user: User): Promise<string> {
  const userDocPath = `users/${user.uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    if (userSnap.exists()) {
      const existingHhId = userSnap.data().householdId;
      if (typeof existingHhId === 'string' && existingHhId.length > 0) {
        return existingHhId;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  const householdId = sanitizeId(`hh-${user.uid.slice(0, 16)}`);
  const hhPath = `households/${householdId}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Roommate').slice(
    0,
    BLUEPRINT_LIMITS.MEMBER_NAME_MAX,
  );
  const inviteCode = `HC-${user.uid.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;

  try {
    const existingHh = await getDoc(doc(db, 'households', householdId));
    if (!existingHh.exists()) {
      await setDoc(doc(db, 'households', householdId), {
        name: `${displayName}'s Household`.slice(0, BLUEPRINT_LIMITS.HOUSEHOLD_NAME_MAX),
        ownerId: user.uid,
        inviteCode,
        weekNumber: 6,
        cycleStartIso: '2026-11-30',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Seed bounded initial roommates, chores, and occupancy once for the newly created household
      const batch = writeBatch(db);
      const seededMembers = INITIAL_MEMBERS.map((m, idx) =>
        idx === 0
          ? { ...m, id: sanitizeId(user.uid), name: displayName, uid: user.uid, role: 'admin' as const }
          : m,
      );
      const firstId = seededMembers[0].id;

      for (const m of seededMembers) {
        batch.set(doc(db, 'households', householdId, 'members', m.id), {
          name: m.name.slice(0, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
          uid: m.uid ?? '',
          role: m.role,
          color: m.color,
          rotationOrder: m.rotationOrder,
          points: m.points,
          streak: m.streak,
          completedCount: m.completedCount,
          onTimeCount: m.onTimeCount,
          active: m.active,
          joinedAt: serverTimestamp(),
        });
      }

      const initialChores = createInitialChores().slice(0, 6).map((c) => ({
        ...c,
        assigneeId: c.assigneeId === 'ana' ? firstId : c.assigneeId,
        nextAssigneeId: c.nextAssigneeId === 'ana' ? firstId : c.nextAssigneeId,
        completedBy: c.completedBy === 'ana' ? firstId : c.completedBy,
      }));

      for (const c of initialChores) {
        batch.set(doc(db, 'households', householdId, 'chores', c.id), {
          title: c.title.slice(0, BLUEPRINT_LIMITS.CHORE_TITLE_MAX),
          description: (c.description ?? '').slice(0, BLUEPRINT_LIMITS.CHORE_DESC_MAX),
          roomId: c.roomId,
          priority: c.priority,
          recurrence: c.recurrence,
          points: c.points,
          assigneeId: c.assigneeId,
          nextAssigneeId: c.nextAssigneeId,
          status: c.status,
          dueAtIso: c.dueAtIso,
          ...(c.completedAtIso ? { completedAtIso: c.completedAtIso } : {}),
          ...(c.completedBy ? { completedBy: c.completedBy } : {}),
          locked: c.locked,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const room of Object.values(INITIAL_OCCUPANCY)) {
        batch.set(doc(db, 'households', householdId, 'occupancy', room.roomId), {
          roomId: room.roomId,
          occupied: room.occupied,
          occupantId: room.occupantId === 'ana' ? firstId : room.occupantId,
          occupantName: room.occupantId === 'ana' ? displayName : room.occupantName,
          occupantColor: room.occupantColor,
          activity: room.activity.slice(0, BLUEPRINT_LIMITS.ACTIVITY_MAX),
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    }

    await setDoc(doc(db, 'users', user.uid), {
      displayName: displayName.slice(0, 60),
      householdId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, hhPath);
  }

  return householdId;
}

export function subscribeHouseholdData(
  householdId: string,
  callbacks: {
    onHousehold: (info: HouseholdInfo) => void;
    onMembers: (members: Roommate[]) => void;
    onChores: (chores: ChoreItem[]) => void;
    onCompletions: (logs: CompletionRecord[]) => void;
    onOccupancy: (occ: Record<RoomId, RoomOccupancyState>) => void;
  },
): () => void {
  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'households', householdId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onHousehold({
          id: snap.id,
          name: String(d.name ?? 'My Household'),
          ownerId: String(d.ownerId ?? ''),
          inviteCode: String(d.inviteCode ?? 'HC-HOME'),
          weekNumber: Number(d.weekNumber ?? 1),
          cycleStartIso: String(d.cycleStartIso ?? '2026-11-30'),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `households/${householdId}`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'households', householdId, 'members'), orderBy('rotationOrder', 'asc'), limit(30)),
      (snap) => {
        const list: Roommate[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? 'Roommate'),
            uid: typeof data.uid === 'string' && data.uid ? data.uid : undefined,
            role: data.role === 'admin' ? 'admin' : 'member',
            color: String(data.color ?? '#2563EB'),
            rotationOrder: Number(data.rotationOrder ?? 0),
            points: Number(data.points ?? 0),
            streak: Number(data.streak ?? 0),
            completedCount: Number(data.completedCount ?? 0),
            onTimeCount: Number(data.onTimeCount ?? 0),
            active: Boolean(data.active ?? true),
          };
        });
        callbacks.onMembers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/members`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'households', householdId, 'chores'), limit(60)),
      (snap) => {
        const list: ChoreItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title ?? ''),
            description: typeof data.description === 'string' ? data.description : undefined,
            roomId: data.roomId as RoomId,
            priority: data.priority,
            recurrence: data.recurrence,
            points: Number(data.points ?? 20),
            assigneeId: String(data.assigneeId ?? ''),
            nextAssigneeId: String(data.nextAssigneeId ?? ''),
            status: data.status,
            dueAtIso: String(data.dueAtIso ?? new Date().toISOString()),
            completedAtIso: typeof data.completedAtIso === 'string' ? data.completedAtIso : undefined,
            completedBy: typeof data.completedBy === 'string' ? data.completedBy : undefined,
            locked: Boolean(data.locked),
          };
        });
        callbacks.onChores(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/chores`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'households', householdId, 'completions'),
        orderBy('completedAt', 'desc'),
        limit(80),
      ),
      (snap) => {
        const list: CompletionRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            choreId: String(data.choreId ?? ''),
            choreTitle: String(data.choreTitle ?? ''),
            roomId: data.roomId as RoomId,
            memberId: String(data.memberId ?? ''),
            memberName: String(data.memberName ?? ''),
            weekNumber: Number(data.weekNumber ?? 1),
            pointsAwarded: Number(data.pointsAwarded ?? 0),
            onTime: Boolean(data.onTime),
            completedAtIso: toIso(data.completedAt),
          };
        });
        callbacks.onCompletions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/completions`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'households', householdId, 'occupancy'), limit(10)),
      (snap) => {
        const next: Record<RoomId, RoomOccupancyState> = { ...INITIAL_OCCUPANCY };
        for (const d of snap.docs) {
          const data = d.data();
          const roomId = d.id as RoomId;
          next[roomId] = {
            roomId,
            occupied: Boolean(data.occupied),
            occupantId: String(data.occupantId ?? ''),
            occupantName: String(data.occupantName ?? ''),
            occupantColor: String(data.occupantColor ?? '#2563EB'),
            activity: String(data.activity ?? ''),
            updatedAtIso: toIso(data.updatedAt),
          };
        }
        callbacks.onOccupancy(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/occupancy`),
    ),
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function createChoreDoc(householdId: string, chore: ChoreItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `households/${householdId}/chores/${chore.id}`;
  try {
    await setDoc(doc(db, 'households', householdId, 'chores', chore.id), {
      title: chore.title.slice(0, BLUEPRINT_LIMITS.CHORE_TITLE_MAX),
      description: (chore.description ?? '').slice(0, BLUEPRINT_LIMITS.CHORE_DESC_MAX),
      roomId: chore.roomId,
      priority: chore.priority,
      recurrence: chore.recurrence,
      points: chore.points,
      assigneeId: chore.assigneeId,
      nextAssigneeId: chore.nextAssigneeId,
      status: chore.status,
      dueAtIso: chore.dueAtIso,
      locked: chore.locked,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeChoreDocs(
  householdId: string,
  chore: ChoreItem,
  member: Roommate,
  weekNumber: number,
  onTime: boolean,
  completedAtIso: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `households/${householdId}/chores/${chore.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'households', householdId, 'chores', chore.id), {
      status: 'completed',
      completedAtIso,
      completedBy: member.id,
      locked: true,
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'households', householdId, 'members', member.id), {
      points: member.points + chore.points,
      streak: onTime ? member.streak + 1 : 1,
      completedCount: member.completedCount + 1,
      onTimeCount: member.onTimeCount + (onTime ? 1 : 0),
    });

    const completionId = sanitizeId(`comp-${Date.now()}-${chore.id.slice(0, 12)}`);
    batch.set(doc(db, 'households', householdId, 'completions', completionId), {
      choreId: chore.id,
      choreTitle: chore.title.slice(0, BLUEPRINT_LIMITS.CHORE_TITLE_MAX),
      roomId: chore.roomId,
      memberId: member.id,
      memberName: member.name.slice(0, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      weekNumber,
      pointsAwarded: chore.points,
      onTime,
      recordedBy: uid,
      completedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChoreStatusDoc(
  householdId: string,
  choreId: string,
  status: 'todo' | 'in_progress',
): Promise<void> {
  const path = `households/${householdId}/chores/${choreId}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'chores', choreId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChoreDoc(householdId: string, choreId: string): Promise<void> {
  const path = `households/${householdId}/chores/${choreId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'chores', choreId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function commitMondayRotation(
  householdId: string,
  nextWeekNumber: number,
  nextCycleStartIso: string,
  rotatedChores: ChoreItem[],
): Promise<void> {
  const path = `households/${householdId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'households', householdId), {
      weekNumber: nextWeekNumber,
      cycleStartIso: nextCycleStartIso,
      updatedAt: serverTimestamp(),
    });
    for (const c of rotatedChores) {
      batch.update(doc(db, 'households', householdId, 'chores', c.id), {
        assigneeId: c.assigneeId,
        nextAssigneeId: c.nextAssigneeId,
        status: 'todo',
        locked: false,
        completedAtIso: '',
        completedBy: '',
        dueAtIso: c.dueAtIso,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertOccupancyDoc(
  householdId: string,
  occupancy: RoomOccupancyState,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `households/${householdId}/occupancy/${occupancy.roomId}`;
  try {
    await setDoc(doc(db, 'households', householdId, 'occupancy', occupancy.roomId), {
      roomId: occupancy.roomId,
      occupied: occupancy.occupied,
      occupantId: occupancy.occupantId.slice(0, BLUEPRINT_LIMITS.ID_MAX),
      occupantName: occupancy.occupantName.slice(0, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      occupantColor: occupancy.occupantColor.slice(0, 16),
      activity: occupancy.activity.slice(0, BLUEPRINT_LIMITS.ACTIVITY_MAX),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addMemberDoc(householdId: string, member: Roommate): Promise<void> {
  const path = `households/${householdId}/members/${member.id}`;
  try {
    await setDoc(doc(db, 'households', householdId, 'members', member.id), {
      name: member.name.slice(0, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      uid: member.uid ?? '',
      role: member.role,
      color: member.color,
      rotationOrder: member.rotationOrder,
      points: member.points,
      streak: member.streak,
      completedCount: member.completedCount,
      onTimeCount: member.onTimeCount,
      active: member.active,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePrivateSettings(
  user: User,
  theme: 'light' | 'dark',
  alertSettings: AlertSettings,
): Promise<void> {
  const path = `users/${user.uid}/private/settings`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'private', 'settings'), {
      email: (user.email ?? '').slice(0, 160),
      theme,
      browserPushEnabled: alertSettings.browserPushEnabled,
      quietHoursEnabled: alertSettings.quietHoursEnabled,
      highLeadMinutes: alertSettings.rules.high.leadMinutes,
      mediumLeadMinutes: alertSettings.rules.medium.leadMinutes,
      lowLeadMinutes: alertSettings.rules.low.leadMinutes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
