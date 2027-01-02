// 学习模块注册表：首页按声明顺序展示；每个剧本通过 meta.module 归属一个模块。
// chapters 是模块内的小节名，剧本 register 时用下标引用，决定侧栏的章节分组与编号。
(function (N) {
  N.modules = {
    net: {
      id: 'net',
      order: '第一模块',
      title: '计算机网络基础',
      icon: 'network',
      color: 'ip',
      tagline: '分层、寻址、转发与传输',
      desc: '从五层封装、子网划分与 ARP，到 TCP / UDP、DNS 与 HTTP，把数据包在网络里的每一步走给你看。',
      status: 'ready',
      badge: '11 课时 · 已完整开放',
      level: '基础',
      advice: '建议零基础起步：按「知识点 → 动画演示 → 交互实践」顺序学习，配合实验与排错巩固每一步。',
      chapters: ['网络基础', '网络层', '传输层', '应用层'],
    },
    mobile: {
      id: 'mobile',
      order: '第二模块',
      title: '移动通信原理',
      icon: 'signal',
      color: 'icmp',
      tagline: '从通信系统模型到差错控制与同步',
      desc: '依据《通信原理》20 讲课件完整制作：从通信方式与 PCM，到复用复接、基带码型、数字调制，再到差错控制与同步。',
      status: 'ready',
      badge: '13 课时 · 已完整开放',
      level: '进阶',
      advice: '建议先修第一模块：公式与计算较多，需具备基础数学与信号概念，按章节顺序逐课学习。',
      chapters: ['通信系统概述', '模拟信号数字化', '数字复用与复接', '数字基带传输', '数字调制', '差错控制与同步'],
    },
    hcia: {
      id: 'hcia',
      order: '特别模块',
      title: 'HCIA-Datacom',
      icon: 'route',
      color: 'hcia',
      tagline: '数通认证：路由交换、WLAN 与 IPv6',
      desc: '依据 HCIA-Datacom 课件制作：数据通信与 IP 路由、以太交换、WLAN、IPv6 与 SDN 自动化，含 VRP 命令行练习。',
      status: 'ready',
      badge: '42 课时 · 已完整开放',
      level: '进阶',
      advice: '面向高阶学生：建议先完成第一模块，课时含 VRP 命令行练习，需能读懂命令。',
      chapters: ['数据通信与网络基础', '构建互联互通的 IP 网络', '构建以太交换网络', 'WLAN 基础', 'IPv6 基础', 'SDN 与自动化基础'],
    },
  };
})(NetViz);
