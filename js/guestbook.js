// 星语铭 - 本地留言系统前端（替换 utterances 评论）
// 依赖后端 API：与站点同端口（/api/messages）

(function () {
    // 前后端同端口部署（无论直连、局域网还是端口映射），API 永远走同源相对路径
    const API_BASE = '';

    // HTML 转义，防 XSS（Markdown 不可用时的回退）
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // 留言 Markdown 渲染：marked 解析 + DOMPurify 消毒（与资料页同一安全管线）
    // 仅支持行内与引用/列表类语法；禁掉图片与标题，防外链追踪和排版炸裂
    function mdRender(text) {
        if (typeof marked === 'undefined' || typeof DOMPurify === 'undefined') {
            // CDN 不可用时回退：纯文本 + 手动换行
            return esc(text).replace(/\n/g, '<br>');
        }
        marked.setOptions({ breaks: true, gfm: true });
        const html = marked.parse(String(text == null ? '' : text));
        const clean = DOMPurify.sanitize(html, {
            FORCE_BODY: true,
            FORBID_TAGS: ['img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'style'],
            FORBID_ATTR: ['style']
        });
        // 链接一律新窗口打开并加 rel
        const tpl = document.createElement('template');
        tpl.innerHTML = clean;
        tpl.content.querySelectorAll('a').forEach(a => {
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        });
        return tpl.innerHTML;
    }

    // 注入样式
    function injectStyles() {
        if (document.getElementById('gb-style')) return;
        const css = `
        .gb-box { background: var(--pure-white, #fff); border-radius: 12px; box-shadow: 0 4px 20px var(--shadow, rgba(0,0,0,.08)); padding: 1.5rem; margin-top: 1.5rem; }
        .gb-form { display: flex; flex-direction: column; gap: .75rem; margin-bottom: 1.5rem; }
        .gb-form input, .gb-form textarea {
            border: 1px solid #d8e2f0; border-radius: 8px; padding: .6rem .8rem;
            font: inherit; font-size: .95rem; outline: none; background: #fafcff; resize: vertical;
        }
        .gb-form input:focus, .gb-form textarea:focus { border-color: var(--sky-blue, #6aa9e9); }
        .gb-form textarea { min-height: 90px; }
        .gb-submit { align-self: flex-end; border: none; border-radius: 8px; padding: .55rem 1.4rem;
            background: linear-gradient(45deg, var(--sky-blue, #6aa9e9), var(--coral-pink, #f49bb0));
            color: #fff; font-size: .95rem; cursor: pointer; }
        .gb-submit:disabled { opacity: .5; cursor: not-allowed; }
        .gb-list { display: flex; flex-direction: column; gap: .9rem; }
        .gb-item { border-left: 3px solid var(--sky-blue, #6aa9e9); background: #f6faff; border-radius: 0 8px 8px 0; padding: .7rem 1rem; }
        .gb-item-head { display: flex; justify-content: space-between; font-size: .85rem; color: var(--text-light, #8a97a8); margin-bottom: .3rem; }
        .gb-item-name { font-weight: 600; color: var(--text-dark, #3a4a5c); }
        .gb-tabs { display: flex; gap: .4rem; margin-bottom: 1rem; border-bottom: 1px solid #e3ebf5; padding-bottom: .6rem; }
        .gb-tab { border: none; background: none; padding: .35rem 1rem; border-radius: 999px; font: inherit; font-size: .9rem; cursor: pointer; color: #8a97a8; transition: all .2s ease; }
        .gb-tab:hover { background: rgba(106,169,233,.12); color: #6aa9e9; }
        .gb-tab.active { background: linear-gradient(45deg, #6aa9e9, #f49bb0); color: #fff; }
        .gb-gh-tip { font-size: .85rem; color: #8a97a8; background: #f6faff; border-radius: 8px; padding: .6rem .8rem; margin-bottom: .8rem; line-height: 1.6; }
        .gb-item-content { word-break: break-word; font-size: .95rem; line-height: 1.7; }
        .gb-item-content p { margin: 0 0 .4em; }
        .gb-item-content p:last-child { margin-bottom: 0; }
        .gb-item-content blockquote { margin: .4em 0; padding: .2em .8em; border-left: 3px solid var(--coral-pink, #f49bb0); color: var(--text-light, #8a97a8); background: rgba(244,155,176,.06); border-radius: 0 6px 6px 0; }
        .gb-item-content code { background: rgba(106,169,233,.12); border-radius: 4px; padding: .1em .35em; font-size: .9em; }
        .gb-item-content pre { background: rgba(106,169,233,.08); border-radius: 6px; padding: .6em .8em; overflow-x: auto; }
        .gb-item-content pre code { background: none; padding: 0; }
        .gb-item-content a { color: var(--sky-blue, #6aa9e9); }
        .gb-item-content ul, .gb-item-content ol { margin: .3em 0; padding-left: 1.4em; }
        .gb-tip { text-align: center; color: var(--text-light, #8a97a8); font-size: .9rem; padding: .8rem 0; }
        .gb-err { color: #e05a6d; font-size: .85rem; }
        `;
        const s = document.createElement('style');
        s.id = 'gb-style';
        s.textContent = css;
        document.head.appendChild(s);
    }

    function getProfileId() {
        return new URLSearchParams(window.location.search).get('id')
            || new URLSearchParams(window.location.search).get('name') || '';
    }

    async function fetchMessages(profileId) {
        const res = await fetch(`${API_BASE}/api/messages?profile=${encodeURIComponent(profileId)}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        return data.messages || [];
    }

    async function submitMessage(profileId, name, content) {
        const res = await fetch(`${API_BASE}/api/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ profile: profileId, name: name, content: content })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || '提交失败');
        return data.message;
    }

    function renderList(container, messages) {
        const list = container.querySelector('.gb-list');
        if (!messages.length) {
            list.innerHTML = '<div class="gb-tip">还没有留言，来写下第一句祝福吧 🌸</div>';
            return;
        }
        list.innerHTML = messages.map(m => `
            <div class="gb-item">
                <div class="gb-item-head">
                    <span class="gb-item-name">${esc(m.name)}</span>
                    <span>${esc(m.time)}</span>
                </div>
                <div class="gb-item-content">${mdRender(m.content)}</div>
            </div>
        `).join('');
    }

    // 入口：把留言板渲染进指定容器
    window.renderGuestbook = function (containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const profileId = getProfileId();
        if (!profileId) return;

        injectStyles();

        container.innerHTML = `
            <div class="gb-box">
                <div class="gb-tabs">
                    <button type="button" class="gb-tab active" data-mode="local">站内留言</button>
                    <button type="button" class="gb-tab" data-mode="github">GitHub 评论</button>
                </div>
                <div class="gb-local">
                    <form class="gb-form">
                        <input type="text" class="gb-name" maxlength="32" placeholder="昵称（留空则为匿名）">
                        <textarea class="gb-content" maxlength="500" placeholder="写下你想说的话…（最多 500 字）&#10;支持 Markdown：**加粗** *斜体* [链接](网址) > 引用 以及行内代码"></textarea>
                        <button type="submit" class="gb-submit">送出留言</button>
                        <span class="gb-err"></span>
                    </form>
                    <div class="gb-list"><div class="gb-tip">加载中…</div></div>
                </div>
                <div class="gb-github" style="display:none">
                    <div class="gb-gh-tip">使用 GitHub 账号登录后即可留言，评论保存在公开仓库 zhch223/engrave 的 Issues 中，GitHub 用户可以看到并回复。</div>
                    <div class="gb-utterances"></div>
                </div>
            </div>
        `;

        const form = container.querySelector('.gb-form');
        const nameInput = container.querySelector('.gb-name');
        const contentInput = container.querySelector('.gb-content');
        const errSpan = container.querySelector('.gb-err');
        const submitBtn = container.querySelector('.gb-submit');

        // 加载已有留言
        fetchMessages(profileId)
            .then(msgs => renderList(container, msgs))
            .catch(() => {
                container.querySelector('.gb-list').innerHTML =
                    '<div class="gb-tip gb-err">留言加载失败，请确认后端服务已启动（' + window.location.host + '）</div>';
            });

        // 提交
        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            errSpan.textContent = '';
            const content = contentInput.value.trim();
            if (!content) { errSpan.textContent = '留言内容不能为空'; return; }

            submitBtn.disabled = true;
            try {
                await submitMessage(profileId, nameInput.value.trim(), content);
                contentInput.value = '';
                const msgs = await fetchMessages(profileId);
                renderList(container, msgs);
            } catch (err) {
                errSpan.textContent = err.message || '提交失败，请稍后重试';
            } finally {
                submitBtn.disabled = false;
            }
        });

        // 页签切换：站内留言 / GitHub 评论
        const tabs = container.querySelectorAll('.gb-tab');
        const localPane = container.querySelector('.gb-local');
        const ghPane = container.querySelector('.gb-github');
        tabs.forEach(t => t.addEventListener('click', function () {
            tabs.forEach(x => x.classList.toggle('active', x === t));
            const gh = t.dataset.mode === 'github';
            localPane.style.display = gh ? 'none' : '';
            ghPane.style.display = gh ? '' : 'none';
            if (gh) loadGithubComments(container.querySelector('.gb-utterances'));
        }));
    };

    // GitHub 评论（utterances）：首次切到该页签时按需加载
    let ghLoaded = false;
    function loadGithubComments(target) {
        if (!target || ghLoaded) return;
        ghLoaded = true;
        let cfg = { repo: 'zhch223/engrave', issueTerm: 'url', label: 'comment', theme: 'github-light' };
        try {
            if (typeof COMMENT_CONFIG !== 'undefined' && COMMENT_CONFIG.utterances) {
                cfg = Object.assign(cfg, COMMENT_CONFIG.utterances);
            }
        } catch (e) {}
        const s = document.createElement('script');
        s.src = 'https://utteranc.es/client.js';
        s.setAttribute('repo', cfg.repo);
        s.setAttribute('issue-term', cfg.issueTerm);
        s.setAttribute('label', cfg.label);
        s.setAttribute('theme', cfg.theme);
        s.setAttribute('crossorigin', 'anonymous');
        s.async = true;
        target.appendChild(s);
    }

    // 覆盖 profile.js 的 utterances 加载入口，改用本地留言板
    document.addEventListener('DOMContentLoaded', function () {
        window.loadUtterances = function () {
            window.renderGuestbook('utterances-container');
        };
    });
})();
