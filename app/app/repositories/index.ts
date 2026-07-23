import { createLocalCrudRepository } from '~/repositories/adapters/local/base'
import { createLocalJournalRepository } from '~/repositories/adapters/local/journalAdapter'
import { createLocalProfileRepository } from '~/repositories/adapters/local/profileAdapter'
import { createLocalAuthRepository } from '~/repositories/adapters/local/authAdapter'
import { resetLocalRepository } from '~/repositories/adapters/local/resetAdapter'
import type { AsuRepository } from '~/repositories/types'
import type { Goal, LifeGoal, Memo, Member, Skill, Task, WeekReview } from '~/types'

export function createRepository(): AsuRepository {
  return {
    auth: createLocalAuthRepository(),
    tasks: createLocalCrudRepository<Task>('tasks'),
    goals: createLocalCrudRepository<Goal>('goals'),
    skills: createLocalCrudRepository<Skill>('skills'),
    memos: createLocalCrudRepository<Memo>('memos'),
    journal: createLocalJournalRepository(),
    weekReview: createLocalCrudRepository<WeekReview>('weekReview'),
    members: createLocalCrudRepository<Member>('members'),
    lifeGoals: createLocalCrudRepository<LifeGoal>('lifeGoals'),
    profile: createLocalProfileRepository(),
    reset: resetLocalRepository,
  }
}
