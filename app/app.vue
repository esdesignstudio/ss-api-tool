<script setup lang="ts">
useHead({
    meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
    ],
    titleTemplate: title => (title ? `${title} | SS API Tool` : 'SS API Tool')
})
</script>

<template>
    <UApp :toaster="{ position: 'bottom-center' }">
        <NuxtLayout>
            <NuxtPage />
        </NuxtLayout>
    </UApp>
</template>
