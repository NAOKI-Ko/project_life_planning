<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()

watch(
  () => auth.screen,
  (s) => {
    if (s === 'login') navigateTo('/login')
    else if (s === 'onboard') navigateTo('/onboard')
    else if (s === 'register-onboard') navigateTo('/register-onboard')
    else if (s === 'app') navigateTo('/app/memo')
  },
  { immediate: true },
)
</script>

<template>
  <div />
</template>
