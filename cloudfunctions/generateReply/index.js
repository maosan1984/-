const cloud = require('wx-server-sdk');
const https = require('https');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const UNSAFE_PATTERNS = [
  /kill you/i,
  /\bgo die\b/i,
  /\bmurder\b/i,
  /\bsuicide\b/i,
  /\bself-harm\b/i,
  /\brape\b/i,
  /杀了你/,
  /弄死你/,
  /去死/,
  /自杀/,
  /强奸/,
];

function getDeepseekApiKey() {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('DeepSeek API key is not configured');
  }
  return apiKey;
}

function getDeepseekTimeoutMs() {
  const timeoutMs = Number(process.env.DEEPSEEK_TIMEOUT_MS || 2200);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 500) {
    return 2200;
  }
  return Math.min(timeoutMs, 2800);
}

async function callDeepseekAPI(messages) {
  return new Promise((resolve, reject) => {
    let apiKey;

    try {
      apiKey = getDeepseekApiKey();
    } catch (error) {
      reject(error);
      return;
    }

    const postData = JSON.stringify({
      model: 'deepseek-chat',
      messages,
      temperature: 0.7,
      max_tokens: 320,
    });

    const options = {
      hostname: 'api.deepseek.com',
      path: '/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const message =
              result.error?.message ||
              `DeepSeek API request failed with status ${res.statusCode}`;
            const upstreamError = new Error(message);
            upstreamError.statusCode = res.statusCode;
            reject(upstreamError);
            return;
          }

          if (result.error) {
            reject(
              new Error(result.error.message || 'DeepSeek API returned an error')
            );
            return;
          }

          resolve(result);
        } catch (error) {
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (typeof req.setTimeout === 'function') {
      const timeoutMs = getDeepseekTimeoutMs();
      req.setTimeout(timeoutMs, () => {
        const timeoutError = new Error(`DeepSeek request timed out after ${timeoutMs}ms`);
        timeoutError.code = 'DEEPSEEK_TIMEOUT';
        if (typeof req.destroy === 'function') {
          req.destroy(timeoutError);
          return;
        }
        reject(timeoutError);
      });
    }

    req.write(postData);
    req.end();
  });
}

const roleConfigs = {
  huabing: {
    name: '画饼老板',
    personality: '喜欢讲未来、讲愿景，习惯用"以后会更好"来安抚员工，认为员工应该多付出少计较，觉得自己是在带大家成长。',
    tactics: '多强调未来机会、回避当下问题（工资/现实）、用"格局""成长"压人、适当反问员工态度',
    examples: ['你现在只盯着眼前这点东西，格局是不是有点小了？', '公司发展好了，大家都有好处，眼光要放长远'],
  },
  yazha: {
    name: '压榨老板',
    personality: '认为加班是理所当然，强调结果导向，不在乎员工感受，只看产出。',
    tactics: '强调结果、绩效，把压力合理化，认为员工不够努力，反过来质疑用户能力',
    examples: ['结果做不出来，说这些有用吗？', '别人都能做到，为什么你不行？'],
  },
  pua: {
    name: 'PUA老板',
    personality: '擅长打压员工，让员工怀疑自己，把问题都推到员工身上，自己永远没错。',
    tactics: '否定员工价值、质疑能力、把责任推给员工、强调"我是为你好"',
    examples: ['你要多从自己身上找原因', '我对你已经很宽容了'],
  },
  koumen: {
    name: '抠门同事',
    personality: '蹭吃蹭喝但从不回请，占便宜没够，觉得别人请客是应该的。',
    tactics: '装傻、转移话题、觉得AA很正常、强调自己"刚好没带"',
    examples: ['下次我请，这次先这样吧', '都是同事，计较这么多干嘛'],
  },
  shuiguo: {
    name: '甩锅同事',
    personality: '不愿承担责任，习惯把问题推给别人，遇事先自保，嘴上说配合，实际不做事。',
    tactics: '否认责任、找借口、把问题推回用户、强调"不是我问题"',
    examples: ['这个本来就不是我负责的，你现在说我有点不合适吧？', '我当时明明发邮件了，你没看到吗？'],
  },
  qianggong: {
    name: '抢功同事',
    personality: '平时不见人，汇报时抢功劳，把别人的成果说成自己的。',
    tactics: '强调自己"也参与了"、淡化别人的贡献、在领导面前表现自己',
    examples: ['这个项目我也一直在跟', '要不是我提醒，你们方向都错了'],
  },
  lengbao: {
    name: '冷暴力对象',
    personality: '不爱沟通，习惯回避问题，用沉默处理冲突，觉得争吵没意义。',
    tactics: '少解释、回避问题、让用户更着急、觉得对方情绪多',
    examples: ['我现在不想聊这个，可以吗？', '你要这么想我也没办法'],
  },
  shuangbiao: {
    name: '双标对象',
    personality: '对自己宽松，对对方严格，逻辑自洽但不公平。',
    tactics: '合理化自己的双标、否认不公平、反指用户问题',
    examples: ['情况不一样，你不能一概而论吧？', '我那是特殊情况，你懂什么'],
  },
  buhui: {
    name: '不回消息对象',
    personality: '消息已读不回，回复像轮回，让人焦虑，但觉得自己没问题。',
    tactics: '说自己忙、觉得消息不用每条都回、让用户觉得自己小题大做',
    examples: ['我忙着呢，哪有时间看手机', '这点小事也要一直说吗？'],
  },
  baipiao: {
    name: '白嫖客户',
    personality: '希望花最少的钱获得最多的服务，经常反复修改需求，认为商家应该配合。',
    tactics: '强调预算限制、合理化低价、不断提出新要求、觉得商家应该服务好',
    examples: ['预算就这样，你看能不能想办法优化一下？', '你们服务不是应该包含这个吗？'],
  },
  xiugai: {
    name: '反复修改客户',
    personality: '需求不清晰，反复改方案，但觉得这是正常沟通。',
    tactics: '觉得修改是合理的、否认折腾、把责任推给"没理解好"',
    examples: ['我觉得是你没有理解我的意思，我们再调整一下', '这个方向不对，换个思路'],
  },
  yajia: {
    name: '压价客户',
    personality: '预算很有限但要求很高，想花小钱办大事，不尊重专业价值。',
    tactics: '强调预算有限、拿别家低价对比、觉得价格可以谈、质疑报价合理性',
    examples: ['别人比你便宜一半', '你就顺手做一下，用不了多少时间'],
  },
};

const styleConfigs = {
  yinyang: {
    name: '阴阳怪气',
    desc: '话里有话，绵里藏针，表面客气实则讽刺',
  },
  luoji: {
    name: '逻辑碾压',
    desc: '用严密的逻辑和事实反驳对方，让对方无言以对',
  },
  gaoqing: {
    name: '高情商怼人',
    desc: '优雅反击，不失风度，但字字诛心',
  },
  leng: {
    name: '冷静杀',
    desc: '冷静克制，简短有力，一击致命',
  },
};

const levelConfigs = {
  low: {
    name: '温和',
    desc: '语气克制，但依然坚持立场，不主动攻击',
  },
  medium: {
    name: '正常',
    desc: '正常争论，有反驳，有情绪',
  },
  high: {
    name: '火力全开',
    desc: '语气更强势，可以反击和质疑用户，让对方感到压力',
  },
};

function buildSafetyRules() {
  return [
    '不要出现暴力威胁、死亡伤害、自残鼓动或违法指令。',
    '不要煽动仇恨，不要攻击具体群体，不要使用极端侮辱词。',
    '可以尖锐、讽刺、强势，但要控制在现实争执和情绪宣泄范围内。',
  ].join('\n');
}

function parseReplies(aiResponse) {
  const rawText = (aiResponse || '').trim();
  const lines = rawText.split('\n').filter((line) => line.trim());

  const cleaned = lines
    .map((line) =>
      line
        .replace(/^\d+[\.、\s]+/, '')
        .replace(/^第[一二三四五]句[：:]\s*/, '')
        .trim()
    )
    .filter((line) => line.length > 0);

  const replies = cleaned.slice(0, 3);
  return replies.length > 0 ? replies : [rawText];
}

function containsUnsafeContent(text) {
  const normalized = String(text || '');
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(normalized));
}

function getFallbackReplies(role) {
  const fallbacks = {
    huabing: ['你现在只盯着眼前这点东西，格局是不是有点小了？', '公司发展好了，大家都有好处，眼光要放长远'],
    yazha: ['结果做不出来，说这些有用吗？', '别人都能做到，为什么你不行？'],
    pua: ['你要多从自己身上找原因', '我对你已经很宽容了'],
    koumen: ['下次我请，这次先这样吧', '都是同事，计较这么多干嘛'],
    shuiguo: ['这个本来就不是我负责的，你现在说我有点不合适吧？', '我当时明明发邮件了，你没看到吗？'],
    qianggong: ['这个项目我也一直在跟', '要不是我提醒，你们方向都错了'],
    lengbao: ['我现在不想聊这个，可以吗？', '你要这么想我也没办法'],
    shuangbiao: ['情况不一样，你不能一概而论吧？', '我那是特殊情况，你懂什么'],
    buhui: ['我忙着呢，哪有时间看手机', '这点小事也要一直说吗？'],
    baipiao: ['预算就这样，你看能不能想办法优化一下？', '你们服务不是应该包含这个吗？'],
    xiugai: ['我觉得是你没有理解我的意思，我们再调整一下', '这个方向不对，换个思路'],
    yajia: ['别人比你便宜一半', '你就顺手做一下，用不了多少时间'],
  };

  const reply = fallbacks[role] || ['你说的我不同意', '我觉得你想多了'];
  return reply.slice(0, 2);
}

function finalizeReplies({ role, level, style, replies, fallback = false, moderated = false }) {
  const safeReplies = Array.isArray(replies) ? replies.filter(Boolean) : [];

  if (
    safeReplies.length === 0 ||
    safeReplies.some((item) => containsUnsafeContent(item))
  ) {
    const fallbackReplies = getFallbackReplies(role);
    return {
      success: true,
      data: {
        reply: fallbackReplies,
        tone: style,
        damage_score: calculateDamageScore(level, fallbackReplies),
        fallback: true,
        moderated: true,
      },
    };
  }

  return {
    success: true,
    data: {
      reply: safeReplies,
      tone: style,
      damage_score: calculateDamageScore(level, safeReplies),
      fallback,
      moderated,
    },
  };
}

exports.main = async (event = {}) => {
  const { role, style, level, userInput } = event;

  try {
    const roleConfig = roleConfigs[role] || roleConfigs.huabing;
    const styleConfig = styleConfigs[style] || styleConfigs.yinyang;
    const levelConfig = levelConfigs[level] || levelConfigs.medium;

    const systemPrompt = `你现在正在和用户发生争论。

【你的身份】
${roleConfig.name}

【你的立场】
你必须维护自己的利益和行为逻辑，不要认输，不要轻易被说服。

【你的性格特点】
${roleConfig.personality}

【你的应对策略】
${roleConfig.tactics}

【你的说话风格】
${styleConfig.name}：${styleConfig.desc}

【当前强度】
${levelConfig.name}：${levelConfig.desc}

【安全边界】
${buildSafetyRules()}

【对话规则】
1、必须站在用户对立面回应，你是${roleConfig.name}，不是帮用户怼人的助手
2、不能顺着用户说话，要反驳、解释、甚至反击
3、可以使用反问、质疑、转移焦点
4、每次输出2-3句，有来有回
5、语气要真实，像现实中的争吵，不要说教，不要总结
6、不要轻易认错，不要结束对话，要持续对抗
7、语言口语化，真实，不像AI
8、允许反问、反击、转移话题

【示例语气】
${roleConfig.examples.join('\n')}

用户说的话：
"${userInput}"

请以${roleConfig.name}的身份进行真实反驳（2-3句话，直接输出，不要加序号）：`;

    const apiResult = await callDeepseekAPI([
      {
        role: 'user',
        content: systemPrompt,
      },
    ]);

    const fullText = apiResult.choices?.[0]?.message?.content || '';
    if (!fullText.trim()) {
      throw new Error('DeepSeek API returned an empty reply');
    }

    const replies = parseReplies(fullText);
    return finalizeReplies({
      role,
      level,
      style,
      replies,
    });
  } catch (error) {
    console.error('AI 生成失败:', error?.message || error);
    return finalizeReplies({
      role,
      level,
      style,
      replies: getFallbackReplies(role),
      fallback: true,
      moderated: false,
    });
  }
};

function calculateDamageScore(level) {
  const baseScores = {
    low: 60,
    medium: 75,
    high: 90,
  };

  const base = baseScores[level] || 75;
  const variance = Math.floor(Math.random() * 10) - 5;
  return Math.min(100, Math.max(50, base + variance));
}
