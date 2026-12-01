const RESOURCE_NAME = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'z_offsetfinder';

/**
 * Tell the Lua side something happened in the NUI.
 * @param {string} name
 * @param {object} data
 */
function post(name, data = {}) {
    return fetch(`https://${RESOURCE_NAME}/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(data),
    }).catch(() => {});
}

const Clipboard = {
    /**
     * The old textarea + execCommand('copy') trick. Newer CEF builds refuse it
     * unless the page has a user gesture, which a SendNUIMessage never is.
     * @param {string} text
     * @returns {boolean}
     */
    legacyCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();

        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (e) {
            ok = false;
        }

        document.body.removeChild(textarea);
        return ok;
    },

    /**
     * @param {string} text
     * @returns {Promise<boolean>}
     */
    async copy(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (e) {
                // Fall through to the legacy path.
            }
        }

        return this.legacyCopy(text);
    },
};

/**
 * Shown when the browser will not let us copy on our own. The player gets NUI
 * focus, so pressing Ctrl+C or the Copy button is a real user gesture and works.
 */
const CopyFallback = {
    element: null,
    input: null,
    button: null,

    build() {
        if (this.element) return;

        const element = document.createElement('div');
        element.className = 'copy-fallback';
        element.innerHTML = `
            <div class="copy-fallback-title">Copy offset</div>
            <div class="copy-fallback-text">Your game blocked automatic copying. Press <b>Ctrl+C</b> or the button below, then <b>Esc</b> to close.</div>
            <input class="copy-fallback-input" type="text" readonly spellcheck="false" />
            <div class="copy-fallback-buttons">
                <button class="copy-fallback-copy" type="button">Copy</button>
                <button class="copy-fallback-close" type="button">Close</button>
            </div>
        `;
        document.body.appendChild(element);

        this.element = element;
        this.input = element.querySelector('.copy-fallback-input');
        this.button = element.querySelector('.copy-fallback-copy');

        this.button.addEventListener('click', () => this.copyFromGesture());
        element.querySelector('.copy-fallback-close').addEventListener('click', () => this.hide());
        this.input.addEventListener('click', () => this.input.select());

        document.addEventListener('keydown', (event) => {
            if (!this.isOpen()) return;

            if (event.key === 'Escape' || event.key === 'Backspace') {
                event.preventDefault();
                this.hide();
            } else if (event.key === 'Enter') {
                event.preventDefault();
                this.copyFromGesture();
            }
        });

        document.addEventListener('copy', () => {
            if (this.isOpen()) this.markCopied();
        });
    },

    isOpen() {
        return this.element !== null && this.element.classList.contains('visible');
    },

    show(text) {
        this.build();
        this.input.value = text;
        this.button.textContent = 'Copy';
        this.element.classList.add('visible');
        this.input.focus();
        this.input.select();
    },

    async copyFromGesture() {
        this.input.focus();
        this.input.select();

        let ok = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(this.input.value);
                ok = true;
            } catch (e) {
                ok = false;
            }
        }
        if (!ok) {
            try {
                ok = document.execCommand('copy');
            } catch (e) {
                ok = false;
            }
        }

        if (ok) this.markCopied();
    },

    markCopied() {
        this.button.textContent = 'Copied!';
        post('copyFallbackCopied');
        setTimeout(() => this.hide(), 600);
    },

    hide() {
        if (!this.isOpen()) return;
        this.element.classList.remove('visible');
        post('copyFallbackClosed');
    },
};

const NUIHandler = {
    async copyToClipboard(text) {
        const ok = await Clipboard.copy(text);
        post('copyResult', { ok });
    },

    handleMessage(data) {
        if (!data || typeof data !== 'object') return;
        const { type, load } = data;

        switch (type) {
            case 'notification':
                NotificationSystem.createToast(load.setType, load.setTitle, load.setDescription, load.setTimeout);
                break;
            case 'keybinds-show':
                KeyDisplaySystem.populateKeybinds(load.setContext);
                KeyDisplaySystem.show();
                break;
            case 'keybinds-hide':
                KeyDisplaySystem.hide();
                break;
            case 'keybinds-toggle':
                KeyDisplaySystem.toggle();
                break;
            case 'copy':
                this.copyToClipboard(load);
                break;
            case 'copy-fallback':
                CopyFallback.show(load);
                break;
            default:
                break;
        }
    },
};

window.addEventListener('message', ({ data }) => {
    NUIHandler.handleMessage(data);
});
