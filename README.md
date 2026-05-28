# Daily Todo（Karin Todo List）

**唯一项目目录：`H:\karin-todo-list`**

桌面 Todo 应用，数据保存在本地，关闭后重新打开仍会保留。

> 若你之前用过 `C:\Users\崔益峰\daily-todo`，那是旧副本。请只在本目录开发和打包；关闭 Cursor 后可手动删除 `daily-todo` 文件夹。

## 开发
node版本是20.18.0

```powershell
cd H:\karin-todo-list
npm install
npm run dev
```

## 打包

```powershell
cd H:\karin-todo-list
npm run dist
```

输出：`release\win-unpacked\Daily Todo.exe`（需整文件夹一起使用，不要只复制 exe）

## 设置功能

- 应用标题、标题颜色
- 浅色 / 深色模式、自定义背景色
- 窗口大小（会记住）
- 开机自动启动
- 图标、快捷键、数据存储路径等

## 数据位置

- 默认：`%APPDATA%\karin-todo-list\`
- 可在设置里改存储目录
