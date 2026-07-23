export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface Task {
  id: string
  text: string
  pri: 1 | 2 | 3 | 4 | 5
  date?: string
  time?: string
  deadline?: string
  goalId?: string | null
  msId?: string | null
  done: boolean
  status: TaskStatus
  routine: boolean
  deferred?: boolean
  aiEffort?: string
  completedDate?: string
  nextTaskId?: string | null
}

export interface Milestone {
  id: string
  title: string
  done: boolean
}

export interface Goal {
  id: string
  title: string
  type: 'short' | 'long'
  due?: string
  prog: number
  tags: string[]
  milestones: Milestone[]
}

export interface SkillLog {
  date: string
  minutes: number
  taskText: string
}

export interface Skill {
  id: string
  label: string
  tags: string[]
  xp: number
  log: SkillLog[]
}

export interface Memo {
  id: string
  content: string
  tags: string[]
  date: string
  time: string
  image?: string | null
}

export interface JournalEntry {
  date: string
  mood: string
  condition: string
  sleep: number
  routines: Record<string, boolean>
  goodThing: string
  badThing: string
  tomorrow: string
  saved: boolean
}

export interface WeekReview {
  id: string
  weekStartDate: string
  check: string
  act: string
  saved: boolean
}

export type Relation = 'self' | 'partner' | 'child' | 'parent' | 'sibling' | 'other'

export interface Member {
  id: string
  name: string
  birth: string
  rel: Relation
}

export interface LifeGoal {
  id: string
  text: string
  theme: string
  targetYear: number
  memberId: string
  done: boolean
  doneYear?: number | null
}

export interface Profile {
  birthDate: string
  targetAge: number
  healthAge: number
  remindersEnabled: boolean
  reminderTime: string
}
