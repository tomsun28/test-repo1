const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const SRC_DIR = path.join(__dirname, 'src');
const DIST_DIR = path.join(__dirname, 'dist');
const POSTS_DIR = path.join(SRC_DIR, 'posts');
const PAGES_DIR = path.join(SRC_DIR, 'pages');
const TEMPLATES_DIR = path.join(SRC_DIR, 'templates');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATES_DIR, `${name}.html`), 'utf-8');
}

function parseFrontMatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: content };
  const meta = {};
  match[1].split('\n').forEach(line => {
    const idx = line.indexOf(':');
    if (idx > -1) {
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      meta[key] = value;
    }
  });
  return { meta, body: match[2] };
}

function excerptFrom(body) {
  const firstLine = body
    .split('\n')
    .map(l => l.trim())
    .find(l => l && !l.startsWith('#') && !l.startsWith('-') && !l.startsWith('!'));
  if (!firstLine) return '';
  return firstLine
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .trim();
}

function getPosts() {
  const files = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md'));
  return files.map(file => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf-8');
    const { meta, body } = parseFrontMatter(raw);
    const slug = file.replace(/\.md$/, '');
    return {
      slug,
      title: meta.title || slug,
      date: meta.date || '',
      excerpt: excerptFrom(body),
      html: marked(body),
    };
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function build() {
  ensureDir(DIST_DIR);

  const layout = loadTemplate('layout');
  const posts = getPosts();

  // Build post pages
  const postsOutDir = path.join(DIST_DIR, 'posts');
  ensureDir(postsOutDir);

  for (const post of posts) {
    const html = layout
      .replace('{{title}}', `${post.title} - Chao`)
      .replace('{{content}}', `<article><h1>${post.title}</h1><time>${post.date}</time>${post.html}</article>`);
    fs.writeFileSync(path.join(postsOutDir, `${post.slug}.html`), html);
  }

  // Build index page
  const postList = posts.map(p => {
    const excerpt = p.excerpt ? `<p class="excerpt">${p.excerpt}</p>` : '';
    return `<li><a href="posts/${p.slug}.html">${p.title}</a><time datetime="${p.date}">${p.date}</time>${excerpt}</li>`;
  }).join('\n');
  const indexContent = `<h1>Chao</h1><p class="tagline">个人博客 · 记录生活与技术</p><ul class="post-list">${postList}</ul>`;
  const indexHtml = layout
    .replace('{{title}}', 'Chao - 个人博客')
    .replace('{{content}}', indexContent);
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), indexHtml);

  // Build static pages (e.g. about)
  if (fs.existsSync(PAGES_DIR)) {
    const pageFiles = fs.readdirSync(PAGES_DIR).filter(f => f.endsWith('.md'));
    for (const file of pageFiles) {
      const raw = fs.readFileSync(path.join(PAGES_DIR, file), 'utf-8');
      const { meta, body } = parseFrontMatter(raw);
      const slug = file.replace(/\.md$/, '');
      const title = meta.title || slug;
      const html = layout
        .replace('{{title}}', `${title} - Chao`)
        .replace('{{content}}', `<article><h1>${title}</h1>${marked(body)}</article>`);
      fs.writeFileSync(path.join(DIST_DIR, `${slug}.html`), html);
    }
  }

  // Copy static assets if present
  const staticDir = path.join(SRC_DIR, 'static');
  if (fs.existsSync(staticDir)) {
    fs.cpSync(staticDir, DIST_DIR, { recursive: true });
  }

  console.log(`Built ${posts.length} post(s) to dist/`);
}

build();
