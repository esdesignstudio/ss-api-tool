<script setup lang="ts">
import type { AuthConfig } from '../composables/useApiState'

const props = defineProps<{
    modelValue: AuthConfig
    allowInherit?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [v: AuthConfig] }>()

const typeOptions = computed(() => {
    const base = [
        { value: 'none', label: 'No Auth' },
        { value: 'bearer', label: 'Bearer Token' },
        { value: 'basic', label: 'Basic Auth' },
        { value: 'apikey', label: 'API Key' }
    ]
    if (props.allowInherit) base.unshift({ value: 'inherit', label: 'Inherit from parent' })
    return base
})

const onTypeChange = (t: string) => {
    if (t === 'none') emit('update:modelValue', { type: 'none' })
    else if (t === 'inherit') emit('update:modelValue', { type: 'inherit' })
    else if (t === 'bearer') emit('update:modelValue', { type: 'bearer', token: '' })
    else if (t === 'basic') emit('update:modelValue', { type: 'basic', username: '', password: '' })
    else if (t === 'apikey') emit('update:modelValue', { type: 'apikey', key: '', value: '', in: 'header' })
}

const updateField = (patch: Record<string, unknown>) => {
    emit('update:modelValue', { ...props.modelValue, ...patch } as AuthConfig)
}
</script>

<template>
    <div class="space-y-3 max-w-2xl">
        <UFormField label="Type">
            <USelect
                :model-value="modelValue.type"
                :items="typeOptions"
                class="w-60"
                @update:model-value="onTypeChange"
            />
        </UFormField>

        <template v-if="modelValue.type === 'bearer'">
            <UFormField label="Token">
                <UInput
                    :model-value="modelValue.token"
                    placeholder="{{jwtToken}}"
                    class="w-full font-mono"
                    @update:model-value="updateField({ token: $event })"
                />
            </UFormField>
        </template>

        <template v-else-if="modelValue.type === 'basic'">
            <UFormField label="Username">
                <UInput
                    :model-value="modelValue.username"
                    class="w-full"
                    @update:model-value="updateField({ username: $event })"
                />
            </UFormField>
            <UFormField label="Password">
                <UInput
                    :model-value="modelValue.password"
                    type="password"
                    class="w-full"
                    @update:model-value="updateField({ password: $event })"
                />
            </UFormField>
        </template>

        <template v-else-if="modelValue.type === 'apikey'">
            <UFormField label="Key">
                <UInput
                    :model-value="modelValue.key"
                    class="w-full"
                    @update:model-value="updateField({ key: $event })"
                />
            </UFormField>
            <UFormField label="Value">
                <UInput
                    :model-value="modelValue.value"
                    class="w-full font-mono"
                    @update:model-value="updateField({ value: $event })"
                />
            </UFormField>
            <UFormField label="Add to">
                <USelect
                    :model-value="modelValue.in"
                    :items="[{ value: 'header', label: 'Header' }, { value: 'query', label: 'Query Params' }]"
                    class="w-40"
                    @update:model-value="updateField({ in: $event })"
                />
            </UFormField>
        </template>

        <p
            v-else-if="modelValue.type === 'inherit'"
            class="text-sm text-[var(--text-3)]"
        >
            繼承父層（folder → project default）
        </p>
        <p
            v-else
            class="text-sm text-[var(--text-3)]"
        >
            此請求不發送認證資訊
        </p>
    </div>
</template>
