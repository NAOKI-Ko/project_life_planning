import type {
  Task, Goal, Skill, Memo, JournalEntry, WeekReview, Member, LifeGoal, Profile
} from '~/types'

export interface CrudRepository<T extends { id: string }> {
  list(): Promise<T[]>
  get(id: string): Promise<T | null>
  create(input: Omit<T, 'id'>): Promise<T>
  update(id: string, patch: Partial<T>): Promise<T>
  remove(id: string): Promise<void>
}

export interface AuthRepository {
  login(email: string, password: string): Promise<{ userId: string }>
  register(email: string, password: string): Promise<{ userId: string }>
  logout(): Promise<void>
  currentUser(): Promise<{ userId: string } | null>
}

export interface JournalRepository {
  get(date: string): Promise<JournalEntry | null>
  upsert(entry: JournalEntry): Promise<JournalEntry>
  listRange(from: string, to: string): Promise<JournalEntry[]>
}

export interface ProfileRepository {
  get(): Promise<Profile | null>
  update(patch: Partial<Profile>): Promise<Profile>
}

export interface AsuRepository {
  auth: AuthRepository
  tasks: CrudRepository<Task>
  goals: CrudRepository<Goal>
  skills: CrudRepository<Skill>
  memos: CrudRepository<Memo>
  journal: JournalRepository
  weekReview: CrudRepository<WeekReview>
  members: CrudRepository<Member>
  lifeGoals: CrudRepository<LifeGoal>
  profile: ProfileRepository
  reset(): Promise<void>
}
