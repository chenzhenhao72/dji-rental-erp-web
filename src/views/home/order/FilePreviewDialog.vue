<template>
  <el-dialog v-model="visible" :title="fileName" width="80%" top="5vh" class="workbench-sheet file-preview-sheet workbench-sheet--wide" destroy-on-close @closed="handleClose">
    <div style="text-align: center;">
      <video
        v-if="isVideo"
        ref="videoRef"
        :src="fileUrl"
        controls
        autoplay
        playsinline
        webkit-playsinline
        x5-playsinline
        controlsList="nofullscreen nodownload"
        disablePictureInPicture
        style="max-width:100%;max-height:80vh;border-radius:6px"
      />
      <el-image v-else :src="fileUrl" fit="contain" style="max-height: 80vh;" :preview-src-list="[fileUrl]" hide-on-click-modal />
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: Boolean,
  fileUrl: { type: String, default: '' },
  fileName: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])
const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})
const videoRef = ref(null)

const isVideo = computed(() => {
  const ext = (props.fileName || '').split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'wmv', 'flv', 'mkv'].includes(ext)
})

function handleClose() {
  if (videoRef.value) {
    videoRef.value.pause()
    videoRef.value.removeAttribute('src')
  }
}
</script>
