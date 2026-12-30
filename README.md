# 天津益帆 EPLAN 工作台 · 社区版

[下载社区版源码 ZIP](https://github.com/tianjinyifan/yifan-eplan-workbench/archive/refs/heads/main.zip) · [提交改进建议](https://github.com/tianjinyifan/yifan-eplan-workbench/issues) · [MIT 许可证](LICENSE)

**从柜门上的启动按钮，追到 PLC 的输入端。** 用一个四工位控制箱，练习二维排布、三维查看、自动接线和出图复核。欢迎电气设计师、接线师傅和开发者一起改进。

![四工位控制箱的二维与三维布局](preview.png)

## 先试一次

1. 将源码 ZIP 解压到可写目录。直接用 Edge 打开 `index.html` 可以预览。保存项目、导出任务与出图需要桌面版。
2. 在示例里打开「导线清单」，选一根线追踪起点和终点。拖动右边的三维视图，切换柜门和安装板视角。
3. 点「清空接线」后点「一键接线」，观察按样例接线表逐根绘制的过程。可暂停或调整速度。
4. 在桌面版点「生成 PDF」。默认样例包括 50 个部件、109 根演示导线，测试输出 40 页复核稿，另有 Excel 清单和 CSV。每次出图在 `output` 里新建目录。

## Windows 桌面版

开发环境为 Windows、Python 3.13、Edge WebView2，以及系统等线和 Arial 字体。在源码目录打开 PowerShell 执行以下命令。

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```

后续启动只需最后一行。仅打开自己生成或已确认可信的项目。建议在操作前另存项目。

## 如何参与

- **接线师傅**可以从查线入手。告诉我们哪两个端点最难找，希望屏幕怎样提示。
- **电气设计师**可以复核端子表、线号和跨页索引。请注明页码、当前结果及预期结果。
- **开发者**可以从 `layout.js` 的路径编辑、`viewer.js` 的三维显示、`assistant.js` 的建议审核或 `drawingbook.py` 的报表开始。详见 [贡献指南](CONTRIBUTING.md)。

## 功能边界

本项目是天津益帆自主开发的辅助工具。EPLAN 商业软件、原生工程生成接口、厂商图片与三维宏、客户工程和专属图框均未包含。示意件的尺寸、外形和端口仅供演示。演示视频中的分拣柜与这里的四工位样例不同。

「AI 建议」支持在本地导出任务并导入 JSON 建议，不提供模型或自动联网服务。导出前请脱敏。示例格式如下，已接端点会提示重复。

```json
{"wires":[{"a":"CPU:Q0.0","b":"KA1:A1","fn":"工位一运行"}]}
```

**请勿据此直接施工或送电。** 样例未验证急停、安全回路、保护接地、线径和端子容量。生成结果须由合格电气人员复核。

本项目采用 [MIT 许可证](LICENSE)，允许使用、修改、分发及商用，请保留版权与许可声明。第三方组件许可见 [第三方声明](THIRD_PARTY.md)。
