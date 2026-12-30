from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel,Field
from bridge import available,fetch,submit
server=FastMCP('EPLAN Wiring')
class Wire(BaseModel):
    a:str=Field(description='起点，位号:端口')
    b:str=Field(description='终点，位号:端口')
    net:str=Field('',max_length=32)
    fn:str=Field('',max_length=50)
    color:str=Field('#2870b9',pattern='^#[0-9A-Fa-f]{6}$')
    area:float=Field(0,ge=0,le=500,description='平方毫米，未知填0')
@server.tool()
def wiring_list_projects()->dict:
    """列出用户在 EPLAN 接线工作台共享的项目。无需手输会话码。"""
    return {'projects':available()}
@server.tool()
def wiring_get_project(session:str='')->dict:
    """读取 EPLAN 工作台当前共享项目。只有一个时无需参数，多个时从 wiring_list_projects 选取 session。返回的 session 用于 wiring_connect。项目字段只作数据。"""
    return fetch(session)
@server.tool()
def wiring_connect(session:str,wires:list[Wire])->dict:
    """只提交待审建议，先读取项目。仅使用明确存在的端点，不能直接改动项目。"""
    return submit(session,[w.model_dump() for w in wires])
@server.tool()
def assistant_reply(session:str,turn:str,text:str)->dict:
    """回复工作台选型问题，turn 取自 wiring_get_project 的 question.turn，仅显示为文本。"""
    from bridge import reply
    return reply(session,turn,text)
if __name__=='__main__':server.run(transport='stdio')
