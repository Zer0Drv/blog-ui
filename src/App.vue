<template>
  <router-view />
</template>

<style>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
#app :is(a, button):focus-visible {
  outline: 2px solid #2865a4;
  outline-offset: 2px;
}
.article-link {
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.article-link::after {
  content: '';
  position: absolute;
  inset: 0;
}
.article-link:hover { text-decoration: underline; }
.settings-view, .notifications, .editor-page {
  --el-color-primary: #2865a4;
  --el-color-primary-light-3: #2d6daf;
  --el-text-color-secondary: #606266;
  --el-text-color-placeholder: #606266;
  --el-color-info: #606266;
  --el-color-warning: #85510d;
  --el-color-danger: #aa303a;
}
.upload-label {
  padding: 7px 14px;
  border: 1px solid #c7cbd1;
  border-radius: 4px;
  font-size: 14px;
  color: #414a55;
  line-height: 1.2;
}
.el-upload:focus-visible .upload-label, .el-upload:hover .upload-label {
  border-color: #2865a4;
  color: #2865a4;
}
</style>
