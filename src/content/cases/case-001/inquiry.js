export const interviews = [
  {
    id: "TEST-03", witness: "小酒", source: "TEST-01", evidence: "REC-01", relation: "印证",
    quote: "扑了一下，球……可能从厨房门滚出去了。后来突然有声响，我吓了一跳，就钻进沙发底了。",
    prompt: "哪条记录能听出铃声往哪儿去了，还能听到紧跟着的那声响？",
    lead: "从客厅找声音，再查查小酒钻去的地方。",
    wrong: "光知道我躲在哪儿可不够。你听，先是铃铛，然后才“咚”！",
    reply: "那一声你也听见了？我还以为躲好就没人知道了……我把刚才漏掉的一句补上。",
    finding: "小酒说自己被响动吓到。客厅录音里，向厨房移动的铃声确实在碰撞后中断。",
  },
  {
    id: "TEST-05", witness: "铁胆", source: "TEST-04", evidence: "REC-04", relation: "矛盾",
    quote: "我？晚饭后我就钻到餐桌下睡了，一直睡觉。",
    prompt: "20:15，什么证据能直接指出铁胆当时在哪里？",
    lead: "调查厨房里的声音和铁胆的位置。只听见咀嚼声，还不能认定是谁。",
    wrong: "这上面哪儿写着我在哪儿？再说了，睡着的猫也会磨牙。",
    reply: "……我睡觉的时候，偶尔也会走路。好吧好吧！就两条！离开时我还特意绕了个弯。",
    finding: "铁胆说自己一直睡在桌下。项圈却在 20:15 记录到他停留在厨房矮柜旁。",
  },
  {
    id: "TEST-08", witness: "小流儿", source: "TEST-06", evidence: "FILE-04", relation: "矛盾",
    quote: "我今晚没见过球，也不知道走廊那个箱子为什么歪了。",
    prompt: "哪份现场记录在同一处找到了白色长毛、球形压痕和红色纤维？",
    lead: "沿走廊查她的项圈，再核对胡椒爷爷说的蓝色影子。",
    wrong: "我路过那里，又不代表我就见过球。你要不要看看箱子里面？",
    reply: "好吧，那个箱子是我的宝物馆。借去的东西我都有记账。可是……你会把我的整本目录交出去吗？",
    finding: "小流儿否认见过球，箱内却同时有白色长毛和红球留下的压痕与毛毡。还需核对她的路线。",
    choices: [
      { id: "private", text: "只登记球的去向，目录留给你", reply: "谢谢你。下次见到奇怪的记录，我先悄悄告诉你。", mood: "happy", ending: "你只登记了球的去向。小流儿把目录藏回蓝箱，悄悄在扉页画了一枚小爪印送给你。" },
      { id: "public", text: "把完整目录附在家庭记录里", reply: "那……下一本我要加把锁。球的事我还是会说清楚。", mood: "wary", ending: "你把完整目录附在家庭记录里。小流儿把空白的新本子抱在怀里，开始研究怎么给它加一把锁。" },
    ],
  },
];

export const proof = {
  id: "FACT-04", left: "REC-07", right: "REC-09", relation: "印证",
  title: "两次碰撞",
  prompt: "一份录下楼梯口的声音，一份记录设备撞到障碍物的瞬间。比对两次碰撞各自的时间。",
  lead: "问问胡椒爷爷，沿楼梯口和走廊找小扫的记录。",
  finding: "两次碰撞分别相差约一秒。第二次碰撞后紧跟一声铃响，接下来要看现场轮痕。",
};

// These optional pairs reward free exploration without changing the main case gates.
export const connections = [
  { left: "REC-01", right: "REC-03", relation: "印证", finding: "厨房和客厅都在 20:12:05 录到撞击。两间房的录音指向同一次动静。" },
  { left: "TEST-01", right: "REC-02", relation: "印证", finding: "小酒说自己受惊后钻进沙发底，压力传感器在 20:12:30 记录到了同样的动作。" },
  { left: "TEST-11", right: "REC-12", relation: "印证", finding: "糖心说自己追玩具时撞到了门。19:46 的门磁消息和她的说法吻合。" },
  { left: "TEST-12", right: "REC-13", relation: "印证", finding: "松花翻身时小扫正好经过。睡着大半晚，也能当一回目击者。" },
  { left: "REC-03", right: "REC-04", relation: "关联", finding: "咀嚼声出现的时段，铁胆就在同一个矮柜旁。还要问他到底吃了什么。" },
  { left: "TEST-06", right: "TEST-07", relation: "关联", finding: "小流儿只说要去书房。桂花记得她 20:27 才到，之前还有一段行踪待查。" },
  { left: "FILE-04", right: "FILE-05", relation: "印证", finding: "箱内和箱旁都有绿色丝带。把它拖出半米的东西，可能还留下了别的痕迹。" },
  { left: "REC-08", right: "REC-11", relation: "印证", finding: "任务摘要说要提前返航，路线记录显示小扫 20:38 确实回到了充电座。" },
  { left: "FILE-07", right: "OBS-01", relation: "印证", finding: "检查到的毛毡和铃声都来自后篮，结构图也说明了小物件如何落进去。" },
].map((entry) => ({ ...entry, id: `PAIR:${entry.left}/${entry.right}` }));

export const memories = {};
