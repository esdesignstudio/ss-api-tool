<template>
    <div class="flex h-screen flex-col overflow-hidden bg-[var(--canvas)]">
        <AppHeader />
        <main class="min-h-0 flex-1 overflow-hidden">
            <slot />
        </main>
    </div>
</template>
