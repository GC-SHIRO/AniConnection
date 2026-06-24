# AniConnection

基于 `prototype.html` 视觉还原的轻量 Vue 版本。

## 项目内容

- 前端：Vue 3 + Vite，源码在 `src/`。
- 静态产物：`npm run build` 后输出到 `dist/`。
- 生产服务：`server.js` 使用 Node 内置 HTTP 模块托管 `dist/`。
- 数据存储：个人信息、审核状态和图片路径写入 `data/aniconnection.sqlite`；图片文件写入 `data/uploads/`。
- 接口：`/api/cards` 用于读取、发布、审核和删除扩列卡片。

## 开发

```bash
npm install
npm run dev
```

开发服务由 Vite 启动，主要用于本地调试。

## 构建

```bash
npm run build
```

## 部署

默认生产端口为 `3140`：

```bash
npm run build
npm run serve
```

访问地址：

```text
http://localhost:3140/
```

后台入口：

```text
http://localhost:3140/#admin
```

如需改端口，可通过环境变量覆盖：

```bash
PORT=8080 npm run serve
```

Windows PowerShell：

```powershell
$env:PORT=8080
npm run serve
```

## 服务器部署建议

1. 安装 Node.js 20 或更高版本。
2. 上传项目文件到服务器。
3. 在项目目录执行 `npm ci` 安装依赖。
4. 执行 `npm run build` 生成 `dist/`。
5. 执行 `npm run serve` 启动服务，默认监听 `3140`。
6. 放行服务器防火墙或安全组的 `3140` 端口。

使用 PM2 守护进程：

```bash
npm install -g pm2
npm ci
npm run build
pm2 start server.js --name aniconnection
pm2 save
```

如果需要显式指定端口：

```bash
PORT=3140 pm2 start server.js --name aniconnection
```

前台不会显示后台入口，需要手动访问该地址并输入密码 `131072`。发布后的卡片默认进入待审核状态，后台可手动通过或删除；只有通过审核的卡片会展示在前台扩列墙。

## 从旧版本升级

旧版本使用 `data/cards.json` 保存卡片，并可能把图片以 base64 写在 JSON 里。新版本会在首次启动时自动创建 SQLite 数据库：

```text
data/aniconnection.sqlite
data/aniconnection.sqlite-wal
data/aniconnection.sqlite-shm
data/uploads/
```

升级已有服务器时建议按这个顺序操作：

```bash
pm2 stop aniconnection
cp -a data data.backup.$(date +%Y%m%d%H%M%S)
git pull
npm ci
npm run build
pm2 restart aniconnection
```

首次启动时，如果 SQLite 数据库还没有卡片数据，服务会读取旧的 `data/cards.json` 并导入数据库；旧 JSON 中的 base64 图片会自动转存为 `data/uploads/` 下的图片文件，数据库只保存图片 URL。确认后台数据正常后，可以继续保留 `data/cards.json` 作为备份，也可以自行移走。

部署时请确保 `data/` 目录会被持久化和备份。不要只备份 SQLite 主文件，运行中的 SQLite 还可能有 `-wal` 和 `-shm` 文件；最稳妥的做法是停止服务后备份整个 `data/` 目录。

## 反向代理示例

Nginx 可将域名代理到本机 `3140`：

```nginx
server {
  listen 80;
  server_name example.com;

  location / {
    proxy_pass http://127.0.0.1:3140;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
