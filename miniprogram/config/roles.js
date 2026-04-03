const WORK_ROLES = [
  { id: 'huabing', name: '画饼老板', icon: '🍪', desc: '承诺从不兑现' },
  { id: 'yazha', name: '压榨老板', icon: '💀', desc: '996是福报' },
  { id: 'pua', name: 'PUA老板', icon: '🎭', desc: '打压否定你' },
  { id: 'koumen', name: '抠门同事', icon: '🐭', desc: '蹭吃蹭喝' },
  { id: 'shuiguo', name: '甩锅同事', icon: '🔍', desc: '推卸责任' },
  { id: 'qianggong', name: '抢功同事', icon: '🏆', desc: '摘桃子' },
];

const LOVE_ROLES = [
  { id: 'lengbao', name: '冷暴力对象', icon: '🧊', desc: '已读不回' },
  { id: 'shuangbiao', name: '双标对象', icon: '⚖️', desc: '两套标准' },
  { id: 'buhui', name: '不回消息', icon: '📵', desc: '轮回消息' },
];

const CUSTOMER_ROLES = [
  { id: 'baipiao', name: '白嫖客户', icon: '📦', desc: '想白嫖' },
  { id: 'xiugai', name: '反复修改', icon: '🔁', desc: '改100遍' },
  { id: 'yajia', name: '压价客户', icon: '🪙', desc: '预算有限' },
];

const CATEGORY_ROLE_IDS = {
  boss: ['huabing', 'yazha', 'pua'],
  partner: LOVE_ROLES.map((role) => role.id),
  colleague: ['shuiguo', 'qianggong', 'koumen'],
  customer: CUSTOMER_ROLES.map((role) => role.id),
};

const ROLE_SECTIONS = {
  workRoles: WORK_ROLES,
  loveRoles: LOVE_ROLES,
  customerRoles: CUSTOMER_ROLES,
};

const ALL_ROLES = [...WORK_ROLES, ...LOVE_ROLES, ...CUSTOMER_ROLES];
const ALL_ROLE_IDS = ALL_ROLES.map((role) => role.id);
const ROLE_META = ALL_ROLES.reduce((accumulator, role) => {
  accumulator[role.id] = {
    name: role.name,
    icon: role.icon,
    desc: role.desc,
  };
  return accumulator;
}, {});

const DEFAULT_ROLE_ID = 'huabing';

function isValidRole(roleId) {
  return ALL_ROLE_IDS.includes(roleId);
}

module.exports = {
  CATEGORY_ROLE_IDS,
  ROLE_SECTIONS,
  ROLE_META,
  ALL_ROLE_IDS,
  DEFAULT_ROLE_ID,
  isValidRole,
};
