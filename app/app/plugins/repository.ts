import { createRepository } from '~/repositories'

export default defineNuxtPlugin(() => {
  return {
    provide: {
      repo: createRepository(),
    },
  }
})
