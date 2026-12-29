export const interviews = [
  {
    id: "TEST-02", witness: "66", source: "CHAT-01", evidence: "FILE-02", relation: "矛盾",
    quote: "在我家听我的——昨晚那肯定是系统故障，我没设夜宵。",
    prompt: "哪条原始记录明确写着设置时间和主人标签？",
    lead: "从群聊问起，查雷声、夜宵暗号和零时二十二分的第一轮触发。",
    wrong: "那只说明机器响了！你找到昨晚存设置的那一页了吗？",
    reply: "连我的小标题也在上面……只想请小酒吃一份，真的就一份。后面那些，我也吓了一跳。",
    finding: "66 否认设置夜宵，21:35 的设置记录却带着他的主人标签。",
  },
  {
    id: "TEST-04", witness: "小酒", source: "TEST-03", evidence: "FILE-03", relation: "关联",
    quote: "我只是靠近闪烁面板，真没打算拿五份。",
    prompt: "哪一项把面板上的痕迹直接和小酒的爪子联系了起来？",
    lead: "核对面板触摸次数，再从闪烁面板的痕迹追查扑击动作。",
    wrong: "灯闪了几下和我挨着它有关系吗？除非你找到我的爪印。",
    reply: "我就知道会问爪子……那盏灯一左一右的，谁能忍住？我给你比画一遍吧。",
    finding: "小酒提到靠近闪灯，面板低处留下与他相符的毛发和左前爪痕。仅凭这些还不能判断他的用意。",
  },
  {
    id: "TEST-10", witness: "铁胆", source: "TEST-09", evidence: "REC-08", relation: "印证",
    quote: "我到时五份已经排好，机器早就不响了。",
    prompt: "哪件证据可以核对铁胆从客房出发、到达客厅的时刻？",
    lead: "问问铁胆，沿着客厅的方向查他的夜间活动。",
    wrong: "杯子能证明我吃过，但杯子又不会看表。你查查我从哪儿来的。",
    reply: "这次我真没撒谎！既然你查过时间了，我可以说说是谁把杯子递给我的。",
    finding: "铁胆说自己到场时出粮已经结束。项圈显示，他 00:23:31 才离开客房。",
  },
];

export const proof = {
  id: "FACT-03", left: "REQ-01", right: "REC-09", relation: "矛盾",
  title: "名字和位置",
  prompt: "找出系统最初归因给小流儿的报告，再拿同一时段能证明她在何处的原始记录来核对。",
  lead: "重读异常报告，听听小流儿的异议，再查她休息的地方。",
  finding: "报告把出粮归到了小流儿名下。整个出粮时段，她的睡眠舱却持续承重。再查访客牌为何改变了记录。",
};

// These optional pairs reward free exploration without changing the main case gates.
export const connections = [
  { left: "TEST-01", right: "REC-01", relation: "矛盾", finding: "66 说夜里一直睡觉，可雷声之后的录音里有他喊小酒跟紧的声音。" },
  { left: "FILE-02", right: "REC-02", relation: "印证", finding: "专属设置和第一次触发的节奏都是连续轻拍三下，开头的那份可以单独记账。" },
  { left: "REC-03", right: "REC-04", relation: "印证", finding: "十二次触摸分成四组，每一组都对应一次追逐光点的跃起。" },
  { left: "REC-05", right: "FILE-04", relation: "印证", finding: "急停位置和金色短毛都指向标签架。比较出粮时刻，就知道这次碰撞能影响什么。" },
  { left: "FILE-04", right: "REC-06", relation: "印证", finding: "标签的滑落方向朝着识别区，机器随后确实读到了这张访客牌。" },
  { left: "TEST-07", right: "REC-07", relation: "矛盾", finding: "松花记得吃的是早餐，暖垫却在午夜就记录到他起身又带着空杯回来。" },
  { left: "TEST-11", right: "REC-09", relation: "印证", finding: "小流儿说出粮时还在睡眠舱，舱内压力一直持续到 00:25:40。" },
  { left: "REC-06", right: "REC-10", relation: "印证", finding: "访客牌 00:22:19 离架，一秒后系统就读到了它。标签可以自己滑进识别区。" },
  { left: "FILE-06", right: "TEST-12", relation: "印证", finding: "小流儿说为了留证才把最后一份收起来，封条和完整的食杯支持她的解释。" },
].map((entry) => ({ ...entry, id: `PAIR:${entry.left}/${entry.right}` }));

export const memories = {
  "TEST-03": { witness: "小酒", happy: "上次你连那声“咚”都没漏听。这次我先声明，右爪一直收得好好的！左爪嘛……", wary: "先说好，这回你要听我讲完再下结论。" },
  "TEST-09": { witness: "铁胆", happy: "上回你听完了我的话。这次连项圈记录也给你，尽管查。", wary: "上次你一连拿错了好几份记录。这回先别问我谁递的杯子，我还在生气。" },
  "TEST-11": { witness: "小流儿", happy: "你替我保守了目录的秘密。给你一页私人便签，去看睡眠舱在 00:22 的压力曲线。", wary: "我的目录已经给大家看过一次了。这次，先用能公开的记录说话吧。", hint: "睡眠舱" },
};
