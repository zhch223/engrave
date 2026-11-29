# 星语铭 (engrave.xin)

纪念逝者的网站。原站由晴樱Novi搭建，现在这版是她备考期间由氢氧根重建的，前后端分离，后端只用了 Python 标准库，没有第三方依赖。

站点地址：**[engrave.xin](https://engrave.xin)**

仓库描述里的"站长仍是晴樱Novi"，不是客套话。

## 原项目

本站的原始版本出自 [engrave-ren/engrave-ren](https://github.com/engrave-ren/engrave-ren)，由晴樱Novi搭建的纯静态站。原版完整代码保留在本仓库的 [`original` 分支](https://github.com/zhch223/engrave/tree/original)，提交历史原样保留，没有改动。

现在看到的 main 分支是在原版基础上改造的：加了后端、后台管理、留言和投稿系统，页面结构和视觉风格沿用原站。

站点域名已由原址 **engrave.ren** 迁移至 **engrave.xin**，原域名不再由本站使用。

## 跑起来

```bash
python backend/server.py
```

一个服务全包了，端口 8080：

- 网站本身：http://127.0.0.1:8080/
- 后台：http://127.0.0.1:8080/admin （要登录）
- 手机：同一局域网访问 `http://电脑IP:8080/`，或者走端口映射。留言和投稿都是同源请求，怎么进来都行

账号在 `backend/auth.json`，第一次启动会生成默认的 `admin` / `admin123`，用之前先改掉。

## 文件结构

```
/
├── index.html              # 首页（人物列表、今日生日/祭日）
├── profile.html            # 个人页
├── contribute.html         # 投稿页
├── about.html / compliance.html / 404.html
├── css/style.css          # 全站样式（带手机端适配）
├── js/
│   ├── main.js            # 首页逻辑
│   ├── profile.js         # 个人页逻辑
│   └── guestbook.js       # 留言板
├── data/
│   ├── profiles.json      # 人物 ID 列表
│   └── people/<人物ID>/
│       ├── info.json      # 基本信息
│       ├── bio.md         # 生平（Markdown）
│       ├── avatar.jpg     # 头像
│       └── resources/     # 照片、视频等资料
└── backend/
    ├── server.py          # 后端：静态服务 + API + 管理后台
    ├── admin.html         # 后台界面（留言/资料卡/投稿三个模块）
    ├── auth.json          # 登录账号（不入库）
    ├── messages.json      # 留言数据（不入库）
    └── contributions/     # 投稿文件（不入库）
```

## 后台能干什么

浏览器开 `/admin`，登录后三个标签页：

- 留言管理：看留言、删留言、按人物清空
- 资料卡管理：改 info.json 的字段、写 bio.md、传头像、传资源文件（进 `resources/`）、直接编辑原文件（txt/md/json）
- 投稿管理：看投稿、下载、删

留言和投稿接口是公开的，管理接口全部要登录（会话 24 小时过期）。

## 加新人物

后台「资料卡管理」里点新建就行。想手动加也可以：

1. `data/people/` 下建文件夹，文件夹名就是人物 ID（小写）
2. 写 `info.json`、`bio.md`，头像可选 `avatar.jpg`
3. 把 ID 加进 `data/profiles.json`

### info.json 格式

```json
{
  "id": "example",
  "name": "示例人物",
  "handle": "example",
  "aliases": "示例",
  "location": "示例地点",
  "birthDate": "2000-01-01",
  "passDate": "2024-01-01",
  "summary": "一句话",
  "websites": [
    "[网站名称](https://example.com)"
  ],
  "sources": [
    "[新闻报道](https://example.com/news)"
  ]
}
```

字段就这些：`id` 是文件夹名，`birthDate`/`passDate` 用 `YYYY-MM-DD`。首页的「今日生日」「今日祭日」靠这两个日期驱动——到月对日就显示，忽略年份。守夜人（还在世的管理员）在 info.json 里加 `"watcher": true`，祭日区会自动跳过。

## bio.md 里放图片和视频

文件先传到该人物的 `resources/`（后台可传，或手动拷进去），然后在 bio.md 里：

```markdown
![照片说明](/data/people/<人物ID>/resources/photo.jpg)
[视频标题](/data/people/<人物ID>/resources/clip.mp4)
```

路径以 `/` 开头。图片会直接显示，视频渲染成链接点开播放。想走外链也可以用 raw.githubusercontent.com（图）和 cdn.jsdelivr.net（视频，快）。

## 投稿

导航栏「投稿」进去，任意类型文件，单个 200MB 封顶，有进度条。传的东西只有后台能看到。

## 部署到服务器

线上跑在一台 Windows Server 2019 上，域名 engrave.xin 挂 CDN 后回源到源站。整套流程：

1. 装 Python 3 和 Git for Windows，把仓库 clone 到服务器（如 `C:\engrave`）
2. 服务常驻用 [NSSM](https://nssm.cc) 注册成系统服务，崩溃自动拉起、开机自启：

   ```cmd
   nssm install engrave "C:\Python39\python.exe" "C:\engrave\backend\server.py"
   nssm set engrave AppDirectory C:\engrave
   nssm start engrave
   ```

3. 端口：server.py 默认监听 **80**（`python backend/server.py 8080` 可以临时换端口）。Windows Server 上 80 经常被 IIS 占着，让出来：

   ```cmd
   net stop w3svc
   net stop was
   sc config w3svc start= disabled
   sc config was start= disabled
   ```

4. 防火墙和安全组放行 80（以后上 HTTPS 还要放行 443）

日常更新最省事的路径：服务器上 `git pull` 就生效——静态文件每次请求都是现读的，不用重启服务。

## CDN 加速与缓存

engrave.xin 前面挂了 CDN，回源协议 HTTP、端口 80（源站暂时没有证书，配 HTTPS 回源会 502，登录会直接失败）。

缓存规则按匹配顺序从上到下，「不缓存」必须排在全站缓存之前：

| 优先级 | 匹配条件 | 缓存时间 |
|---|---|---|
| 1 | 路径 `/api`、`/admin` | 不缓存 |
| 2 | 扩展名 `.html` `.json` `.md` `.xml` `.txt` | 不缓存 |
| 3 | 扩展名 `.css` `.js` `.svg` `.woff2` `.ttf` | 7 天 |
| 4 | 扩展名 `.jpg` `.jpeg` `.png` `.webp` `.gif` `.ico` | 30 天 |

两个踩过的坑：

- `/api` 这类**没有扩展名**的路径，按扩展名匹配不到规则，会掉进全站缓存里——留言接口被缓存 7 天的直接后果就是新留言不显示。所以接口必须用路径/目录规则单独排除，并放在最前面
- 页面壳和资料卡数据（html/json/md）不缓存，是为了后台改完立即生效；代价是每次访问都回源，好在这些文件都很小

更新代码或后台换头像后，记得去 CDN 控制台提交一次「URL 刷新」，不然旧文件要等缓存到期。头像和资料照片是全站流量大头，CDN 缓存命中后，源站很小的上行带宽也够用。

## 数据备份

代码推 GitHub，但下面这些只在本地，建议定期备份：

- `backend/messages.json` —— 所有留言
- `backend/contributions/` 和 `backend/contributions.json` —— 投稿文件
- `backend/auth.json` —— 账号配置（备份时注意别外泄）
- `data/people/` —— 人物资料卡（这个其实也推了 GitHub，但后台改完记得 push）
