// Sorting resumes into piles, telling versions apart, and matching them to job postings.
// No DOM in here, so it can be tested on its own.

// ---------- classifier ----------
// How a resume gets filed:
//  1. the file name decides first ("AI resume.pdf" → AI / ML); if it names nothing, the text decides
//  2. words are weighted: !word = signature (3), word = normal (1), ~word = barely counts (0.3);
//     tools everyone lists (Python, Git, SQL…) aren't in here at all
//  3. anything in the top of page 1 (name, headline, first job title) counts 3× more
//  4. the single best pile wins, and its field comes with it
// a trailing * means "any ending" (scalab* → scalable, scalability)
export const SORT_VERSION = 2;
const TAXONOMY = [
  { field: 'CS/Tech', subs: [
    { name: 'AI / ML', file: ['ai', 'ml', 'ai ?/ ?ml', 'machine learning', 'deep learning'],
      kw: ['!pytorch', '!tensorflow', '!jax', '!deep learning', '!machine learning engineer', '!ml engineer', '!neural networks?', '!computer vision', '!reinforcement learning', '!cnns?', '!model training', '!research scientist', 'machine learning', 'keras', 'scikit-learn', 'xgboost', 'cuda', 'nlp', 'transformers?', 'gpus?', 'ml', 'ai', 'mlops', 'mlflow', 'hyperparameter*', 'inference', 'neurips', 'icml', 'cvpr', 'iclr'] },
    { name: 'LLMs & Gen AI', file: ['llms?', 'gen ?ai', 'generative'],
      kw: ['!llms?', '!large language models?', '!rag', '!retrieval[- ]augmented', '!langchain', '!llamaindex', '!prompt engineering', '!agentic', '!fine-?tun*', '!openai', '!anthropic', '!gpt-?[0-9a-z]*', '!vector (databases?|dbs?|stores?)', '!pinecone', '!embeddings?', 'generative ai', 'gen ai', 'hugging ?face', 'chatbots?', 'agents?', 'diffusion', 'lora', 'evals?', 'ai engineer'] },
    { name: 'Data Science', file: ['data scien*', 'analytics'],
      kw: ['!data scientist', '!a/b test*', '!statistical model*', '!hypothesis test*', '!causal inference', '!regression', 'statistics', 'jupyter', 'pandas', 'numpy', 'experimentation', 'forecasting', 'predictive model*', 'tableau', 'looker'] },
    { name: 'Data Engineering', file: ['data eng*'],
      kw: ['!data engineer*', '!airflow', '!spark', '!databricks', '!snowflake', '!dbt', '!etl', '!elt', '!data pipelines?', '!data warehous*', 'kafka', 'bigquery', 'redshift', 'data lakes?', 'hadoop', '~sql'] },
    { name: 'iOS & Apple', file: ['ios', 'swift', 'apple', 'iphone'],
      kw: ['!swiftui', '!uikit', '!xcode', '!ios', '!swift', '!objective-c', '!testflight', '!core data', '!arkit', 'app store', 'cocoapods', 'watchos', 'visionos', 'macos', 'realitykit', 'storekit'] },
    { name: 'Android', file: ['android', 'kotlin'],
      kw: ['!android', '!kotlin', '!jetpack compose', '!jetpack', 'gradle', 'play store'] },
    { name: 'Frontend', file: ['front ?end', 'ui engineer'],
      kw: ['!react', '!front-?end', '!css', '!next\\.?js', '!vue', '!angular', '!svelte', '!tailwind', 'typescript', 'javascript', 'html', 'design systems?', 'accessibility', 'webpack', 'vite', 'redux', 'storybook'] },
    { name: 'Full-Stack Web', file: ['full ?stack', 'web', 'web dev*'],
      kw: ['!full-?stack', '!mern', '!django', '!ruby on rails', '!rails', 'node\\.?js', 'express', 'next\\.?js', 'web apps?', 'laravel', 'php', 'flask', 'supabase', 'firebase', 'vercel'] },
    { name: 'Backend & APIs', file: ['back ?end', 'apis?'],
      kw: ['!back-?end', '!rest(ful)? apis?', '!graphql', '!spring boot', '!microservices?', 'apis?', 'postgres*', 'mysql', 'redis', 'mongodb', 'golang', 'java', 'fastapi', 'grpc', 'databases?', 'orm'] },
    { name: 'Distributed Systems', file: ['distributed', 'systems?', 'system design', 'infra'],
      kw: ['!distributed systems?', '!system design', '!consensus', '!raft', '!paxos', '!low[- ]latency', '!high[- ]throughput', '!fault[- ]toleran*', '!replication', '!sharding', 'scalab*', 'concurren*', 'kafka', 'cassandra', 'rust', 'c\\+\\+', 'storage engines?', 'high availability'] },
    { name: 'Cloud & DevOps', file: ['devops', 'sre', 'cloud', 'platform'],
      kw: ['!kubernetes', '!k8s', '!terraform', '!ci/cd', '!devops', '!site reliability', '!sre', '!helm', '!ansible', '!infrastructure as code', '!prometheus', '!grafana', 'jenkins', 'github actions', 'observability', 'on-?call', 'cloud', '~aws', '~gcp', '~azure', '~docker'] },
    { name: 'Security', file: ['security', 'cyber*', 'pentest*'],
      kw: ['!penetration test*', '!pentest*', '!appsec', '!application security', '!siem', '!incident response', '!owasp', '!threat model*', '!red team', '!blue team', '!soc analyst', '!cissp', '!oscp', '!security engineer', 'vulnerab*', 'malware', 'cryptograph*', 'security', 'burp suite', 'nmap', 'zero trust'] },
    { name: 'Games & Graphics', file: ['games?', 'game ?dev', 'graphics'],
      kw: ['!unity', '!unreal', '!game dev*', '!game design*', '!godot', '!shaders?', '!opengl', '!vulkan', '!directx', '!level design', '!gameplay', 'c#', 'rendering', 'blender', '3d'] },
    { name: 'Embedded & Hardware', file: ['embedded', 'firmware', 'hardware'],
      kw: ['!firmware', '!embedded', '!rtos', '!fpgas?', '!verilog', '!vhdl', '!microcontrollers?', '!arm cortex', '!bare[- ]metal', 'pcb', 'i2c', 'spi', 'uart', 'stm32', 'arduino', 'raspberry pi', 'oscilloscope', 'linux kernel', 'device drivers?'] },
    { name: 'Robotics', file: ['robotics?', 'robots?'],
      kw: ['!ros2?', '!robotics', '!slam', '!motion planning', '!control systems?', '!kinematics', '!path planning', 'lidar', 'sensor fusion', 'autonomous', 'drones?', 'gazebo', 'mujoco'] },
    { name: 'Web3', file: ['web3', 'crypto', 'blockchain'],
      kw: ['!solidity', '!smart contracts?', '!ethereum', '!web3', '!blockchain', '!defi', '!evm', 'nfts?', 'crypto*', 'hardhat'] },
  ]},
  { field: 'Finance', subs: [
    { name: 'Investment Banking', file: ['investment banking', 'ib', 'banking'],
      kw: ['!investment banking', '!m&a', '!mergers', '!pitch ?books?', '!lbos?', '!dcf', 'capital markets', 'valuation*', 'comps', 'financial model*', 'analyst program'] },
    { name: 'PE & VC', file: ['private equity', 'venture', 'vc', 'pe'],
      kw: ['!private equity', '!venture capital', '!due diligence', '!deal sourcing', '!portfolio compan*', 'funds?', 'cap tables?', 'term sheets?', 'investments?'] },
    { name: 'Quant & Trading', file: ['quant*', 'trading', 'trader'],
      kw: ['!quantitative', '!quant', '!trading', '!derivatives', '!stochastic', '!options pricing', '!market making', 'alpha', 'backtest*', 'time series', 'risk model*', 'hedge funds?', 'kdb', 'high[- ]frequency', 'volatility'] },
    { name: 'Corporate Finance', file: ['fp&a', 'finance', 'corporate finance'],
      kw: ['!fp&a', '!financial planning', '!budgeting', '!variance analysis', 'forecasting', 'corporate finance', 'treasury', 'p&l', 'board reporting'] },
    { name: 'Accounting & Audit', file: ['accounting', 'audit', 'cpa', 'tax'],
      kw: ['!cpa', '!gaap', '!ifrs', '!audit*', '!accounting', '!bookkeeping', 'tax', 'reconciliation*', 'accounts payable', 'accounts receivable', 'general ledger', 'quickbooks', 'sox'] },
    { name: 'Fintech', file: ['fintech', 'payments?'],
      kw: ['!fintech', '!payments?', '!stripe', '!plaid', '!kyc', '!aml', 'lending', 'card issuing', 'ledgers?'] },
  ]},
  { field: 'Design', subs: [
    { name: 'Product / UX', file: ['ux', 'ui', 'ui ?/ ?ux', 'product design*', 'designer'],
      kw: ['!ux', '!user research', '!figma', '!wireframe*', '!usability', '!interaction design', '!product designer', '!ux designer', 'prototyp*', 'user flows?', 'personas?', 'journey map*', 'ui', 'design systems?'] },
    { name: 'Brand & Visual', file: ['brand*', 'graphic*', 'visual'],
      kw: ['!graphic design*', '!branding', '!visual identity', '!typography', '!illustrator', '!indesign', '!brand identity', 'photoshop', 'logos?', 'print', 'packaging', 'art direction'] },
    { name: 'Motion & 3D', file: ['motion', '3d', 'animation', 'animator'],
      kw: ['!motion design*', '!motion graphics', '!after effects', '!cinema ?4d', '!blender', '!maya', '!houdini', '!3d model*', '!animation', 'animator', 'rigging', 'compositing'] },
  ]},
  { field: 'Business', subs: [
    { name: 'Product Management', file: ['product manag*', 'pm', 'product'],
      kw: ['!product manag*', '!product owner', '!roadmaps?', '!prds?', '!go-to-market', 'okrs?', 'stakeholders?', 'user stories', 'jira', 'prioritiz*', 'launch*'] },
    { name: 'Growth & Marketing', file: ['marketing', 'growth', 'seo'],
      kw: ['!marketing', '!seo', '!sem', '!growth', '!paid (social|search|media)', '!content strategy', '!hubspot', '!email marketing', '!social media', 'campaigns?', 'brand', 'ctr', 'cac', 'funnels?', 'copywriting', 'google ads'] },
    { name: 'Sales & Partnerships', file: ['sales', 'bd', 'partnerships?', 'business development'],
      kw: ['!sales', '!quota', '!account executive', '!business development', '!partnerships?', '!salesforce', 'crm', 'pipeline', 'b2b', 'cold call*', 'lead generation', 'arr'] },
    { name: 'Consulting & Strategy', file: ['consult*', 'strategy'],
      kw: ['!consulting', '!consultant', '!mckinsey', '!bain', '!bcg', '!deloitte', '!accenture', '!management consult*', 'strategy', 'client engagements?', 'market sizing', 'workstreams?'] },
    { name: 'Operations', file: ['operations', 'ops'],
      kw: ['!operations', '!supply chain', '!logistics', '!process improvement', '!six sigma', '!lean', 'vendors?', 'procurement', 'inventory', 'kpis?', 'sops?'] },
    { name: 'Founders', file: ['founder', 'startup', 'entrepreneur*'],
      kw: ['!co-?founder', '!founder', '!founded', 'startups?', 'raised', 'seed', 'pre-seed', 'y combinator', 'bootstrapp*'] },
  ]},
  { field: 'Engineering', subs: [
    { name: 'Mechanical', file: ['mechanical', 'mech'],
      kw: ['!solidworks', '!mechanical engineer*', '!finite element', '!fea', '!ansys', '!gd&t', 'cad', 'thermodynamics', 'manufacturing', 'cnc', 'fluid', 'prototyp*'] },
    { name: 'Electrical', file: ['electrical', 'ee'],
      kw: ['!electrical engineer*', '!circuit design', '!altium', '!power electronics', '!spice', 'pcb', 'signal processing', 'analog', 'oscilloscope', 'matlab', 'circuits?'] },
    { name: 'Civil', file: ['civil', 'structural'],
      kw: ['!civil engineer*', '!structural', '!autocad', '!revit', '!construction', 'surveying', 'geotechnical', 'concrete', 'transportation'] },
    { name: 'Aerospace', file: ['aerospace', 'aero', 'aviation'],
      kw: ['!aerospace', '!aerodynamics', '!propulsion', '!avionics', '!flight', 'cfd', 'orbital', 'spacecraft', 'nasa', 'spacex', 'satellites?'] },
  ]},
  { field: 'Science & Health', subs: [
    { name: 'Lab Research', file: ['research', 'lab', 'phd'],
      kw: ['!laboratory', '!research assistant', '!pcr', '!western blot', '!cell culture', '!peer-reviewed', '!publications?', 'thesis', 'ph\\.?d', 'biology', 'chemistry', 'physics', 'microscopy'] },
    { name: 'Biotech & Pharma', file: ['biotech', 'pharma*'],
      kw: ['!biotech*', '!pharma*', '!clinical trials?', '!drug discovery', '!fda', '!gmp', 'assays?', 'regulatory', 'crispr', 'genomics'] },
    { name: 'Clinical & Nursing', file: ['nurs*', 'clinical', 'medical', 'rn'],
      kw: ['!registered nurse', '!rn', '!nursing', '!patient care', '!clinical', '!hospital', 'patients?', 'ehr', 'emr', 'hipaa', 'bls', 'acls', 'epic'] },
    { name: 'Public Health', file: ['public health', 'epidemiolog*'],
      kw: ['!public health', '!epidemiolog*', '!global health', 'community health', 'health policy', 'biostatistics'] },
  ]},
  { field: 'Creative & Media', subs: [
    { name: 'Writing & Journalism', file: ['writ*', 'journalis*', 'editor', 'copywrit*'],
      kw: ['!journalis*', '!reporter', '!editor', '!copywrit*', '!content writ*', '!published', 'articles?', 'editorial', 'newsletters?', 'blogs?'] },
    { name: 'Film & Video', file: ['film', 'video', 'editor'],
      kw: ['!video edit*', '!premiere pro', '!final cut', '!davinci resolve', '!cinematograph*', '!filmmak*', 'producer', 'directed', 'youtube', 'post-production'] },
    { name: 'Music & Audio', file: ['music', 'audio', 'sound'],
      kw: ['!ableton', '!logic pro', '!pro tools', '!audio engineer*', '!sound design', '!music production', 'mixing', 'mastering', 'composer'] },
  ]},
  { field: 'Other', subs: [
    { name: 'Education', file: ['teach*', 'tutor*', 'education'],
      kw: ['!teacher', '!teaching', '!tutor*', '!curriculum', '!lesson plans?', 'students', 'classroom', 'instruct*'] },
    { name: 'Law & Policy', file: ['law', 'legal', 'policy', 'paralegal'],
      kw: ['!juris doctor', '!paralegal', '!law clerk', '!litigation', '!legal research', 'policy', 'compliance', 'legislat*', 'bar admission'] },
  ]},
];
const rx = (k) => new RegExp('(?<![a-z0-9])' + k.replace(/\*$/, '[a-z]*') + '(?![a-z0-9])', 'gi');
for (const f of TAXONOMY) for (const s of f.subs) {
  s.field = f.field;
  s.fileRe = s.file.map(rx);
  s.words = s.kw.map((k) => ({ w: k[0] === '!' ? 3 : k[0] === '~' ? 0.3 : 1, re: rx(k.replace(/^[!~]/, '')) }));
}
const SUBS = TAXONOMY.flatMap((f) => f.subs);
const HEAD = 500;   // characters at the top of page 1 that count extra

// "Kareem_iOSResume-v2.pdf" → "Kareem iOS Resume v2"
const tidyName = (n) => n.replace(/\.pdf$/i, '').replace(/([a-zA-Z])([A-Z][a-z])/g, '$1 $2').replace(/[_\-.]+/g, ' ');

function textScore(s, text) {
  const head = text.slice(0, HEAD);
  let n = 0;
  for (const { w, re } of s.words) {
    n += w * Math.min(3, (text.match(re) || []).length);   // one word repeated can't win alone
    n += w * 2 * Math.min(1, (head.match(re) || []).length);
  }
  return n;
}

export function classify(text, name = '') {
  const file = tidyName(name);
  const fileHits = SUBS.map((s) => ({ s, f: s.fileRe.filter((re) => { re.lastIndex = 0; return re.test(file); }).length }));
  const topFile = Math.max(...fileHits.map((x) => x.f));
  const pool = topFile > 0 ? fileHits.filter((x) => x.f === topFile).map((x) => x.s) : SUBS;
  const ranked = pool.map((s) => ({ s, n: textScore(s, text) })).sort((a, b) => b.n - a.n);
  const best = ranked[0];
  if (topFile === 0 && best.n < 3) return { field: 'Other', sub: 'Unsorted', alt: null, v: SORT_VERSION };
  return { field: best.s.field, sub: best.s.name, alt: ranked[1]?.n > 0 ? ranked[1].s.name : null, v: SORT_VERSION };
}

// ---------- versions ----------
// "AI_Resume_v2 (1).pdf", "AI resume FINAL Dec 2025" → "ai": same key = versions of one resume
const NOISE = /(?<![a-z0-9])(v(er(sion)?)? ?\d+|final|latest|new|updated?|copy|draft|edited|resume|résumé|cv|\d{1,4}|jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?|spring|summer|fall|winter)(?![a-z0-9])/g;
export function versionKey(name) {
  const base = tidyName(name).toLowerCase();
  const k = base.replace(/[()[\]]/g, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
  return k || base.trim();
}

// ---------- matching a job posting ----------
// tools that matter when matching a posting, but say nothing about which pile a resume goes in
const SKILLS = ['python', 'java', 'javascript', 'typescript', 'sql', 'nosql', 'aws', 'gcp', 'azure', 'docker', 'git', 'linux', 'c\\+\\+', 'c#', 'golang', 'rust', 'scala', 'ruby', 'kotlin', 'swift', 'excel', 'matlab', 'bash', 'agile', 'scrum', 'postgres*', 'mysql', 'mongodb', 'redis', 'kafka', 'spark', 'react', 'node\\.?js', 'graphql', 'html', 'css', 'figma', 'tableau', 'jira', 'unit test*', 'ci/cd', 'object[- ]oriented', 'data structures', 'algorithms', 'computer science', 'mobile', 'open source', 'startups?'];
const TERMS = (() => {
  const m = new Map();
  const add = (k, w) => { if ((m.get(k)?.w ?? -1) < w) m.set(k, { key: k, w, re: rx(k) }); };
  for (const s of SUBS) for (const k of s.kw) add(k.replace(/^[!~]/, ''), k[0] === '!' ? 3 : k[0] === '~' ? 1 : 1);
  for (const k of SKILLS) add(k, 1);
  return [...m.values()];
})();

// the skills a posting asks for, as written in the posting, most important first
export function jobTerms(text) {
  const out = [];
  for (const t of TERMS) {
    const hits = text.match(t.re);
    if (!hits) continue;
    out.push({ key: t.key, re: t.re, label: hits[0].trim(), imp: t.w * (1 + Math.min(2, hits.length - 1) * 0.5) });
  }
  return out.sort((a, b) => b.imp - a.imp);
}

// rank resumes against a posting: how much of what it asks for each one covers (80%),
// plus whether it sits in the same pile as the posting would (20%)
export function matchResumes(jobText, resumes) {
  const terms = jobTerms(jobText);
  const job = classify(jobText, '');
  const total = terms.reduce((n, t) => n + t.imp, 0);
  const ranked = resumes.map((r) => {
    const text = r.text || '';
    const has = terms.map((t) => { t.re.lastIndex = 0; return t.re.test(text); });
    const got = terms.reduce((n, t, i) => n + (has[i] ? t.imp : 0), 0);
    const pile = r.sub === job.sub ? 1 : r.field === job.field ? 0.5 : 0;
    const score = total ? 0.8 * (got / total) + 0.2 * pile : 0.5 * pile;
    // missing words, without repeats or ones already inside a longer missing phrase ("databases" in "vector databases")
    const miss = [...new Set(terms.filter((t, i) => !has[i]).map((t) => t.label))];
    const low = miss.map((m) => m.toLowerCase());
    const missing = miss.filter((m, i) => low.indexOf(low[i]) === i && !low.some((o, j) => j !== i && o.length > low[i].length && (' ' + o + ' ').includes(' ' + low[i] + ' '))).slice(0, 10);
    return { r, score, missing, matched: has.filter(Boolean).length };
  }).sort((a, b) => b.score - a.score);
  return { ranked, job, terms: terms.length };
}
