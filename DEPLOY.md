# 江岸慢慢讲 · 部署与交接

**23 号 / T04 / 3.4 发布版**。供接手机器的部署人员、智能体和本单评委使用。评审仓库为 [clinsons-cloud/saig-23-jiang-an-guide-review](https://github.com/clinsons-cloud/saig-23-jiang-an-guide-review)。[线上导览](https://saig.lantian.online/23/) 与 [运行版本](https://saig.lantian.online/23/about.json) 用于核验。查 [VERSION 提交历史](https://github.com/clinsons-cloud/saig-23-jiang-an-guide-review/commits/main/VERSION) 中 3.4 对应的完整提交和时间。

## 1　确认版本与依赖

在完整的源码根目录操作。发布后用下列命令记录实际提交号及时间，并按同一提交核对 GitHub 文件树和应用版本。未带 Git 的目录需随交接记录取得准确提交号。不要用旧提交号标识新版。

~~~sh
git log -1 --format='%H %cI'
git status --short
cat VERSION
python3 -c 'import sys, sqlite3; print(sys.version, sqlite3.sqlite_version)'
~~~

要求 Python 3.9 以上、带 sqlite3 的标准库、SQLite 3.24 以上及 Bash。无需 pip、Node 或外部数据库。建议在 Chrome 或 Safari 打开。电脑本地听写另需 macOS 26、Swift 及已安装的离线语言包。英文朗读依赖设备语音。

[前端](frontend/)负责手机界面、路线、地图、语音和本机进度。[业务后台](backend/)提供同源接口并校验史料。[数据库](database/)含 SQLite 建表和读写代码。运行数据不放入评审仓库。系统图和逐题评分见 [README](README.md)。

## 2　配置、启动和停止

干净目录可直接离线启动。使用赛事模型时，把获准使用的配置放在站点之外的私有文件中，权限设为 600。以 [.env.example](.env.example) 为格式。脚本读取外部 SAIG_ENV_FILE 或项目私有 .env。SAIG_API_KEY 和 SAIG_MODEL 也可由服务环境提供。不要在命令行、日志、前端、演示和公开仓库中输出凭据。使用赛事指定接口，模型为 qwen3.8-flash。

~~~sh
./deploy.sh
# 若端口已占用，另选端口
./deploy.sh 18224
~~~

运行脚本会执行根目录 [serve.py](serve.py)，打印 Python、SQLite、实际启动指令、版本和访问地址。默认只监听本机。打开 [游客导览](http://127.0.0.1:18223/)、[后台核验](http://127.0.0.1:18223/console)、[出处清单](http://127.0.0.1:18223/出处清单.html)。需要在可信局域网演示时，可单独使用 `SAIG_LAN=1 ./deploy.sh 18223`。后台只允许本机访问。Ctrl+C 停止前台进程。

## 3　实际写入与重启复验

1. 首次启动按 [schema.sql](database/schema.sql) 建表。默认文件为 data/guide.sqlite3。可设置 SAIG_DB_PATH 指向独立、持久且仅服务用户可写的文件，重启时保持路径一致。
2. 在游客页选亲子三站。后台的 route_plans 记录站序与语言。再选一次相同路线，次数加一。服务终端可看到匿名站序。
3. 在已配置模型时，输入“巴公房子哪年动工？”。核对 1901 年动工、1910 年建成及 S02。检查 evidence_events 的方式、史料编号、来源编号和耗时。缓存和本地检索分开计数。直接在浏览器被拦截的提问不会发给模型。
4. 停止服务，再按相同配置启动。刷新后台，对照前后的路线和问答。点「展开实际表结构」核对 SQLite 建表语句。下面的命令可在装有 sqlite3 命令行工具的环境只读复核。

~~~sh
sqlite3 -readonly "${SAIG_DB_PATH:-data/guide.sqlite3}" 'PRAGMA integrity_check; SELECT stops_json,language,selections FROM route_plans; SELECT mode,count(*) FROM evidence_events GROUP BY mode;'
python3 -B -m unittest discover -s tests -v
~~~

## 4　公网部署与回退

只有获得本版发布授权后才操作服务器。既有域名路径为 https://saig.lantian.online/23/ 。这是共享站点的独立路径。部署时保证 /23/ 下的静态资源、about.json、route/record 和 agent/ask 由同版服务处理。由 HTTPS 反代剥离 /23/ 前缀，保留浏览器 Origin，并将上游 Host 设为回环地址。只转发游客界面和接口，后台及数据文件不对外开放。

生产环境使用独立的 systemd 服务和版本目录。为应用设置只读的 WorkingDirectory，由服务管理器从网站目录之外加载私有环境变量。为 SQLite 配置 StateDirectory=saig23、StateDirectoryMode=0700，应用版本切换时保留已有数据库。等价启动示例如下。

~~~sh
SAIG_DB_PATH=/var/lib/saig23/guide.sqlite3 SAIG_PUBLIC_BASE=https://saig.lantian.online/23/ ./deploy.sh 8723
~~~

升级前独立备份并验证程序、配置、服务单元及 SQLite 一致性快照。切换后检查服务状态、启动日志、实际域名、版本、音频、问答与持久写入。公网 /console 和 /console.json 都应不可用。若失败，先保存现场，恢复上一版程序和兼容配置，复核原地址。单独保留升级后的数据，不用旧库覆盖新增记录。

## 5　交接核验

按 [一页说明](docs/一页说明.pdf) 演示两条路线、通用开场、第二站续听、双语问答、逐条出处和拒编。切换深浅色并验证关键操作。记录运行版、GitHub 固定提交、时间及访问结果。正式源码字段填本单评委能打开的仓库根地址。评审视频只在发布版明确获准后连续录制，须展示真实域名、启动与日志、GitHub 目录和代码、数据库、部署文件、问答结果及对应证据。字幕与实际操作同步，总时长控制在 90 秒内。
