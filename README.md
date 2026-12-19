# 江岸慢慢讲 · 23 号

在武汉江岸的十栋老建筑前，点一栋听故事，也可以说出兴趣和时间，让导览排出游览顺序。每句史实都能追到资料原文。遇到缺乏依据的问题，导览会提示“暂无确切资料”。

**3.4**　[打开线上导览](https://saig.lantian.online/23/) · [公开史料清单](https://saig.lantian.online/23/出处清单.html) · [运行版本](https://saig.lantian.online/23/about.json)

[前端](frontend/) · [业务后台](backend/) · [SQLite 数据库](database/) · [部署说明](DEPLOY.md) · [启动脚本](deploy.sh) · [一页说明](docs/一页说明.pdf) · [五张实测图](docs/关键截图/)

在线直接点「选路线」即可开始。核对数据库和后台时请在本机启动下方程序。

## 在本机运行

准备 Python 3.9 及以上、标准库 sqlite3 和 Bash。无需安装第三方 Python 包。在项目根目录运行以下命令。

~~~sh
./deploy.sh
~~~

打开 [游客导览](http://127.0.0.1:18223/) 或 [本机后台](http://127.0.0.1:18223/console)。不用导入文件。根目录的 [VERSION](VERSION) 标记应用版本。网页的 [about.json](http://127.0.0.1:18223/about.json) 可回读运行版本。若本机端口已用，可运行 `./deploy.sh 18224` 并换用该端口。

- **看路线**　点「选路线」，亲子探访显示三站，火车与银行显示四站。点「路线图」保存 1920 × 1080 图片。路网和步行估时只供参考。
- **听故事**　点建筑先听欢迎词，再听报站和正文。切到第二站，关页后从同一浏览器、同一网址重开，点「继续」。点「••• → 重新开始一个新的规划」清除路线进度。
- **换配色**　顶栏的「深色 / 浅色」可直接切换。点「••• → 界面主题」选暖色、冷色或黑色。后台与出处清单也可切换。
- **问史实**　输入“詹天佑故居是谁设计的？”，点击答案的编号。切换 EN 后可问 “Who designed this house?”。要求编造历史人物的私人对话，核对拒答。
- **查记录**　在[后台](http://127.0.0.1:18223/console)看站序、累计次数和服务端问答。点「展开实际表结构」查看运行库建表语句，点史料编号核对原句。停止并重启同一数据库，记录应保留。

## 代码与数据流

~~~text
游客手机 / 浏览器
 └─ frontend/    HTML、CSS、JavaScript
    ├─ 路线规划、路网绘图、音频、中文续听、主题记忆
    └─ POST route/record 或 agent/ask
           ↓
 backend/server.py    Python HTTP 接口与静态资源白名单
    ├─ backend/agent.py    选取史料编号、校验、拒答与本地回退
    └─ database/store.py    写入和读取 SQLite
           ├─ route_plans       站序、语言、次数、时间
           └─ evidence_events   处理方式、证据与出处编号、耗时
                         ↓
 backend/console.html   仅本机 /console，通过 /console.json 查看记录
~~~

| 目录 | 主要实现 |
| --- | --- |
| [frontend/](frontend/) | [导览入口](frontend/index.html)、[交互](frontend/app.js)、[路线](frontend/route.js)、[地图](frontend/slide.js)、[播放](frontend/player.js)、[主题](frontend/theme.js)、[配色](frontend/theme.css) |
| [backend/](backend/) | [接口与监听](backend/server.py)、[模型与证据校验](backend/agent.py)、[本机核验](backend/console.html) |
| [database/](database/) | [建表 SQL](database/schema.sql)、[读写与汇总](database/store.py)。运行库默认生成在 data/guide.sqlite3，和源码分开 |
| [tests/](tests/) | [重启、读写及权限](tests/test_system.py)、[音轨和史料](tests/test_content.py) |

## 模型与资料

- **qwen3.8-flash** 用于匹配中英文问题与史料。服务器只接受有效编号，用户看到的是已收录的原句和出处。启用后会向赛事模型发送问题文字、相关编号和资料，勿输入私人信息。浏览器直接回答或拦截的问题不写入服务端日志。
- **Kokoro 中文语音**用于预制欢迎词、报站与建筑故事。英文朗读和即时回答使用设备语音。听写需要系统支持和授权。[语音模型来源](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)
- **无密钥也能用**。离线检索、路线、已有音轨和出处清单可用。模型接入见[部署说明](DEPLOY.md)。公开源码仅提供[空白配置模板](.env.example)。
- [双语史料](frontend/records.js)收录 94 条建筑资料、3 条街区资料和 23 个政府网站来源。[出处清单](frontend/出处清单.html)与导览共用同一份数据。原文按资料定位词查找。意象插画标明为 AI 插画，地图道路数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL。
- 「附近听」的模拟到站使用建筑参考坐标。真实定位须主动授权，每次只读一次，在浏览器内比较距离。数据库不保存游客位置、身份、提问原文、IP 或录音。

## T04 验收

| 题面要求 | 分值 | 实际复核方式 |
| --- | ---: | --- |
| 导师 20 问至少答对 17 问 | 35 | 十栋建筑换样提问，按原文逐题核对。自测题与正式导师验收分开 |
| 每条史实有出处 | 30 | 展开讲稿或答案，点编号查看发布单位、标题、原文和定位词 |
| 不编造 | 20 | 对缺失资料和虚构对白明确拒答。编造史实或戏说历史人物会使本单归零 |
| 说明完整 | 15 | 对照一页说明、五张关键截图、系统图、部署说明与实测记录 |

运行 `python3 -B -m unittest discover -s tests -v` 完成本地自动复验。五分钟演示与评审视频是两项不同的交付。仓库提交与部署状态以实际远端和运行结果为准。
