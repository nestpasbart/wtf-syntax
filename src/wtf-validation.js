// wtf-validation.js

(function() {

    // Default messages
    const defaultMessages = {
        min: (param) => `Must be at least ${param} characters`,
        max: (param) => `Must be no more than ${param} characters`,
        match: () => `Fields must match`,
        phone: () => `Enter a valid phone number`,
        required: () => `This field is required`,
        email: () => `Enter a valid email`,
        url: () => `Enter a valid URL`,
        minSelect: (param) => `Select at least ${param} option${param > 1 ? 's' : ''}`,
        maxSelect: (param) => `Select at most ${param} option${param > 1 ? 's' : ''}`
    };

    // Validator functions (return true if valid)
    const validators = {
        min: (value, param) => value.length >= parseInt(param),
        max: (value, param) => value.length <= parseInt(param),
        match: (value, param, form) => {
            const otherField = form.querySelector(`[name="${param}"]`);
            return otherField && value === otherField.value;
        },
        phone: (value) => {
            const digits = value.replace(/\D/g, '');
            return digits.length >= 10 && digits.length <= 15;
        }
    };

    // Parse "min:8|Custom message" format
    function parseRule(rule) {
        const msgMatch = rule.match(/^([^|]+)\|(.+)$/);
        if (msgMatch) {
            const [, rulePart, message] = msgMatch;
            const [name, param] = rulePart.split(':');
            return { name, param, message };
        }
        const [name, param] = rule.split(':');
        return { name, param, message: null };
    }

    // Get validators from field's data attribute
    function getValidators(field) {
        const rules = field.dataset.validate;
        if (!rules) return [];

        return rules.split(';').map(parseRule);
    }

    // Validate a single field
    function validateField(field, form) {
        // Disabled fields (hidden by @if, or an unused "Other" box) are not checked or sent
        if (field.disabled) return [];
        const value = field.value;
        const errors = [];

        // Check HTML5 validity first (email, url, required)
        if (!field.validity.valid) {
            if (field.validity.valueMissing) {
                errors.push(defaultMessages.required());
            } else if (field.validity.typeMismatch) {
                if (field.type === 'email') errors.push(defaultMessages.email());
                if (field.type === 'url') errors.push(defaultMessages.url());
            }
        }

        // Check custom validators (only if field has value or is required)
        if (value || field.required) {
            for (const { name, param, message } of getValidators(field)) {
                if (validators[name] && !validators[name](value, param, form)) {
                    errors.push(message || defaultMessages[name](param));
                }
            }
        }

        return errors;
    }

    // Show/hide error message
    function showError(field, errors) {
        // Radio buttons share one message per question, under the whole group
        const group = field.type === 'radio' ? field.closest('.checkbox-group, .scale-field') : null;
        if (group) {
            const old = group.querySelector(':scope > .wtf-error');
            if (old) old.remove();
            field.classList.toggle('wtf-invalid', errors.length > 0);
            group.classList.toggle('wtf-invalid', errors.length > 0);
            if (errors.length > 0) {
                const errorEl = document.createElement('div');
                errorEl.className = 'wtf-error';
                errorEl.textContent = errors[0];
                group.appendChild(errorEl);
            }
            return;
        }
        const existing = field.parentNode.querySelector('.wtf-error');
        if (existing) existing.remove();

        field.classList.toggle('wtf-invalid', errors.length > 0);

        if (errors.length > 0) {
            const errorEl = document.createElement('div');
            errorEl.className = 'wtf-error';
            errorEl.textContent = errors[0];
            field.parentNode.appendChild(errorEl);
        }
    }

    // Show/hide error on a checkbox group container
    function showGroupError(group, error) {
        const existing = group.querySelector('.wtf-error');
        if (existing) existing.remove();

        group.classList.toggle('wtf-invalid', !!error);

        if (error) {
            const errorEl = document.createElement('div');
            errorEl.className = 'wtf-error';
            errorEl.textContent = error;
            group.appendChild(errorEl);
        }
    }

    // Initialize "Other" option toggle behavior
    function initOtherOptions(form) {
        // Handle checkbox "Other" options
        form.querySelectorAll('.other-option input[type="checkbox"][data-other-toggle]').forEach(checkbox => {
            const textInput = checkbox.parentNode.querySelector('.other-input');
            if (!textInput) return;

            checkbox.addEventListener('change', () => {
                textInput.disabled = !checkbox.checked;
                if (!checkbox.checked) {
                    textInput.value = '';
                } else {
                    textInput.focus();
                }
            });
        });

        // Handle radio "Other" options - need to watch all radios in the same group
        form.querySelectorAll('.other-option input[type="radio"][data-other-toggle]').forEach(otherRadio => {
            const textInput = otherRadio.parentNode.querySelector('.other-input');
            if (!textInput) return;

            const radioName = otherRadio.name;
            const allRadios = form.querySelectorAll(`input[type="radio"][name="${radioName}"]`);

            allRadios.forEach(radio => {
                radio.addEventListener('change', () => {
                    const isOtherSelected = otherRadio.checked;
                    textInput.disabled = !isOtherSelected;
                    if (!isOtherSelected) {
                        textInput.value = '';
                    } else {
                        textInput.focus();
                    }
                });
            });
        });
    }

    // Validate checkbox group selection limits
    function validateCheckboxGroup(group) {
        const minSelect = group.dataset.minSelect ? parseInt(group.dataset.minSelect) : null;
        const maxSelect = group.dataset.maxSelect ? parseInt(group.dataset.maxSelect) : null;

        if (minSelect === null && maxSelect === null) return null;

        const checkboxes = group.querySelectorAll('input[type="checkbox"]');
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;

        if (minSelect !== null && checkedCount < minSelect) {
            return defaultMessages.minSelect(minSelect);
        }
        if (maxSelect !== null && checkedCount > maxSelect) {
            return defaultMessages.maxSelect(maxSelect);
        }
        return null;
    }

    // Validate all fields in a step container
    function validateStep(step, form) {
        let hasErrors = false;

        // Validate regular fields
        const fields = step.querySelectorAll('input, select, textarea');
        fields.forEach(field => {
            const errors = validateField(field, form);
            showError(field, errors);
            if (errors.length > 0) hasErrors = true;
        });

        // Validate checkbox groups
        const groups = step.querySelectorAll('.checkbox-group[data-min-select], .checkbox-group[data-max-select]');
        groups.forEach(group => {
            if (isHiddenByCondition(group)) return;
            const error = validateCheckboxGroup(group);
            showGroupError(group, error);
            if (error) hasErrors = true;
        });

        return !hasErrors;
    }

    // Initialize multi-step form navigation
    function initMultiStep(form) {
        const steps = form.querySelectorAll('.wtf-step');
        const progress = form.querySelector('.wtf-progress');
        let currentStep = 0;

        // Build progress indicator (progress bar)
        if (progress && steps.length > 0) {
            const percent = (1 / steps.length) * 100;
            let progressHTML = '<div class="wtf-progress-bar">';
            progressHTML += `<div class="wtf-progress-fill" style="width: ${percent}%"></div>`;
            progressHTML += '</div>';
            progress.innerHTML = progressHTML;
        }

        function goToStep(index) {
            if (index < 0 || index >= steps.length) return;

            steps.forEach((step, i) => {
                step.classList.toggle('active', i === index);
            });

            // Update progress bar
            if (progress) {
                const fill = progress.querySelector('.wtf-progress-fill');
                if (fill) {
                    const percent = ((index + 1) / steps.length) * 100;
                    fill.style.width = `${percent}%`;
                }
            }

            currentStep = index;
            form.dataset.step = index;

            // Scroll to top of form
            form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        // Add click handlers for navigation buttons
        form.addEventListener('click', (e) => {
            if (e.target.classList.contains('wtf-next')) {
                e.preventDefault();
                // Validate current step before proceeding
                const currentStepEl = steps[currentStep];
                if (validateStep(currentStepEl, form)) {
                    goToStep(currentStep + 1);
                } else {
                    // Focus first invalid field
                    const firstInvalid = currentStepEl.querySelector('.wtf-invalid');
                    if (firstInvalid) firstInvalid.focus();
                }
            } else if (e.target.classList.contains('wtf-prev')) {
                e.preventDefault();
                goToStep(currentStep - 1);
            }
        });

        // Allow clicking on progress dots to navigate (only to completed steps)
        if (progress) {
            progress.addEventListener('click', (e) => {
                const dot = e.target.closest('.wtf-progress-dot');
                if (dot) {
                    const targetStep = parseInt(dot.dataset.step);
                    // Only allow going back, not forward
                    if (targetStep < currentStep) {
                        goToStep(targetStep);
                    }
                }
            });
        }
    }


    // ---------- Conditional blocks (@if ... @end) ----------

    function isHiddenByCondition(el) {
        const cond = el.closest('.wtf-cond');
        return !!(cond && cond.hidden) || !!(cond && cond.parentElement && isHiddenByCondition(cond.parentElement));
    }

    // Current answer(s) of a field, by name. Disabled fields count as unanswered.
    function getAnswers(form, name) {
        const fields = Array.from(form.querySelectorAll(`[name="${name}"], [name="${name}[]"]`))
            .filter(f => !f.disabled);
        const answers = [];
        fields.forEach(f => {
            if (f.type === 'radio' || f.type === 'checkbox') {
                if (f.checked) answers.push(f.value);
            } else if (f.value !== '') {
                answers.push(f.value);
            }
        });
        return answers;
    }

    function evaluateCondition(form, cond) {
        const answers = getAnswers(form, cond.dataset.ifField);
        if (answers.length === 0) return false; // Unanswered: keep the block hidden
        let values = [];
        try { values = JSON.parse(cond.dataset.ifValues || '[]'); } catch (e) {}
        const norm = v => String(v).trim().toLowerCase();
        const wanted = values.map(norm);
        const hit = answers.some(a => wanted.includes(norm(a)));
        return cond.dataset.ifOp === 'ne' ? !hit : hit;
    }

    function updateConditions(form) {
        const conds = Array.from(form.querySelectorAll('.wtf-cond'));
        // Two passes so nested blocks settle after their parent changes
        for (let pass = 0; pass < 2; pass++) {
            conds.forEach(cond => { cond.hidden = !evaluateCondition(form, cond); });
            form.querySelectorAll('.wtf-cond input, .wtf-cond select, .wtf-cond textarea').forEach(field => {
                const off = isHiddenByCondition(field);
                if (off && !field.disabled) {
                    field.disabled = true;
                    field.dataset.wtfCondOff = '1';
                    showError(field, []);
                } else if (!off && field.dataset.wtfCondOff) {
                    field.disabled = false;
                    delete field.dataset.wtfCondOff;
                }
            });
        }
    }

    function initConditions(form) {
        if (!form.querySelector('.wtf-cond')) return;
        const update = () => updateConditions(form);
        form.addEventListener('change', update);
        form.addEventListener('input', update);
        update();
    }

    // ---------- Shuffled options (Label: (shuffle)) ----------

    function initShuffle(form) {
        form.querySelectorAll('.checkbox-group[data-shuffle]').forEach(group => {
            const items = Array.from(group.children).filter(el =>
                el.classList.contains('check-item') || el.classList.contains('radio-item'));
            const movable = items.filter(el => !el.hasAttribute('data-pin'));
            const pinned = items.filter(el => el.hasAttribute('data-pin'));
            for (let i = movable.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [movable[i], movable[j]] = [movable[j], movable[i]];
            }
            // Shuffled options first, pinned ones (Other, I don't know) stay at the end
            movable.concat(pinned).forEach(el => group.appendChild(el));
        });
    }

    // ---------- Separate storage (@store name ... @end) ----------

    // Splits the answers into one set per destination: "main" plus one per @store block
    function collectBuckets(form) {
        const buckets = {};
        Array.from(form.elements).forEach(field => {
            if (!field.name || field.disabled) return;
            if (['submit', 'button', 'reset', 'file'].includes(field.type)) return;
            if ((field.type === 'radio' || field.type === 'checkbox') && !field.checked) return;
            if (field.value === '') return;
            const store = field.closest('.wtf-store');
            const bucket = store ? store.dataset.store : 'main';
            buckets[bucket] = buckets[bucket] || new URLSearchParams();
            buckets[bucket].append(field.name.replace(/\[\]$/, ''), field.value);
        });
        return buckets;
    }

    // Sends each set to its own endpoint, so answers and contact details never travel together
    async function sendBuckets(form, buckets) {
        const method = 'POST';
        const sends = Object.entries(buckets).map(([name, params]) => {
            const url = form.getAttribute(`data-endpoint-${name}`);
            if (!url) {
                console.warn(`WTF: no endpoint for "${name}". Add "action${name === 'main' ? '' : '-' + name}:" to the frontmatter.`);
                return Promise.resolve();
            }
            // no-cors so Google Apps Script web apps and similar endpoints accept it
            return fetch(url, { method, body: params, mode: 'no-cors' });
        });
        await Promise.all(sends);
    }

    function showThanks(form) {
        const message = form.dataset.thanks || 'Thank you, your answers have been sent.';
        const box = document.createElement('div');
        box.className = 'wtf-thanks';
        box.textContent = message;
        form.replaceWith(box);
    }


    // ---------- One question at a time (layout: one-at-a-time) ----------

    const ONE_CSS = `
form[data-layout="one-at-a-time"] [data-wtf-off] { display: none !important; }
form[data-layout="one-at-a-time"] .wtf-step > .wtf-step-nav { display: none !important; }
form[data-layout="one-at-a-time"] .wtf-one-nav { display: flex; justify-content: space-between; gap: 12px; }
form[data-layout="one-at-a-time"] .wtf-one-nav .wtf-next,
form[data-layout="one-at-a-time"] .wtf-one-nav .wtf-submit { margin-left: auto; }
form[data-layout="one-at-a-time"] .wtf-screen-enter { animation: wtfScreenIn .25s ease-out; }
@keyframes wtfScreenIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { form[data-layout="one-at-a-time"] .wtf-screen-enter { animation: none; } }`;

    function injectOneCss() {
        if (document.getElementById('wtf-one-css')) return;
        const style = document.createElement('style');
        style.id = 'wtf-one-css';
        style.textContent = ONE_CSS;
        document.head.appendChild(style);
    }

    function isQuestion(el) {
        return el.classList.contains('form-group');
    }

    // Walk the form in order and cut it into screens: each question together
    // with the text right before it. Text with no question after it in its
    // section is added to the last screen, or becomes a screen of its own.
    function buildScreens(form) {
        const containers = form.querySelectorAll('.wtf-step').length
            ? Array.from(form.querySelectorAll('.wtf-step'))
            : [form];
        const screens = [];
        containers.forEach(container => {
            const items = [];
            const walk = parent => {
                Array.from(parent.children).forEach(child => {
                    if (child.matches('.wtf-step-nav, .wtf-step-title, .wtf-progress, .req-legend, .wtf-one-nav')) return;
                    if (child.matches('.wtf-cond, .wtf-store')) { walk(child); return; }
                    items.push(child);
                });
            };
            walk(container);

            let pending = [];
            let lastScreen = null;
            items.forEach(el => {
                pending.push(el);
                if (isQuestion(el)) {
                    lastScreen = { step: container, items: pending, question: el };
                    screens.push(lastScreen);
                    pending = [];
                }
            });
            if (pending.length) {
                const onlyButtons = pending.every(el => el.matches('button, .form-btn'));
                if (lastScreen && !onlyButtons) lastScreen.items.push(...pending);
                else if (!lastScreen) screens.push({ step: container, items: pending, question: null });
                else lastScreen.items.push(...pending);
            }
        });
        return screens;
    }

    function initOneAtATime(form) {
        injectOneCss();
        const screens = buildScreens(form);
        if (!screens.length) return;
        const allItems = screens.flatMap(s => s.items);
        const steps = Array.from(form.querySelectorAll('.wtf-step'));

        // Progress bar (reuse the multi-step one, or add one)
        let progress = form.querySelector('.wtf-progress');
        if (!progress) {
            progress = document.createElement('div');
            progress.className = 'wtf-progress';
            form.insertBefore(progress, form.firstChild);
        }
        progress.innerHTML = '<div class="wtf-progress-bar"><div class="wtf-progress-fill" style="width:0%"></div></div>';
        const fill = progress.querySelector('.wtf-progress-fill');

        // Navigation: Back / Next, and Submit on the last screen
        form.querySelectorAll('button.form-btn[type="submit"]').forEach(b => b.setAttribute('data-wtf-off', ''));
        const nav = document.createElement('div');
        nav.className = 'wtf-step-nav wtf-one-nav';
        nav.innerHTML = '<button type="button" class="wtf-btn wtf-prev">\u2039 Back</button>'
            + '<button type="button" class="wtf-btn wtf-next">Next \u203a</button>'
            + '<button type="submit" class="wtf-btn wtf-submit">Submit</button>';
        form.appendChild(nav);
        const prevBtn = nav.querySelector('.wtf-prev');
        const nextBtn = nav.querySelector('.wtf-next');
        const submitBtn = nav.querySelector('.wtf-submit');

        // A screen is skipped when its question is hidden by skip logic
        const isLive = s => !(s.question ? isHiddenByCondition(s.question) : s.items.every(isHiddenByCondition));
        const nextLive = (from, dir) => {
            for (let i = from + dir; i >= 0 && i < screens.length; i += dir) if (isLive(screens[i])) return i;
            return -1;
        };

        let current = -1;
        function show(index, focus) {
            current = index;
            const screen = screens[index];
            allItems.forEach(el => el.setAttribute('data-wtf-off', ''));
            screen.items.forEach(el => {
                el.removeAttribute('data-wtf-off');
                el.classList.remove('wtf-screen-enter');
            });
            if (screen.question) { void screen.question.offsetWidth; screen.question.classList.add('wtf-screen-enter'); }
            steps.forEach(s => s.classList.toggle('active', s === screen.step));
            form.dataset.screen = index;

            const live = screens.map((s, i) => i).filter(i => isLive(screens[i]));
            const pos = Math.max(0, live.indexOf(index));
            fill.style.width = ((pos + 1) / live.length * 100) + '%';

            const isLast = nextLive(index, 1) === -1;
            prevBtn.style.visibility = nextLive(index, -1) === -1 ? 'hidden' : 'visible';
            nextBtn.style.display = isLast ? 'none' : '';
            submitBtn.style.display = isLast ? '' : 'none';

            if (focus) {
                const field = screen.items.map(el => el.querySelector && el.querySelector('input[type=text], input[type=email], input[type=url], input[type=tel], input[type=password], input[type=date], textarea, select')).find(Boolean);
                if (field && !field.disabled) field.focus({ preventScroll: true });
            }
            if (form.getBoundingClientRect().top < 0) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function validateScreen() {
            let ok = true;
            screens[current].items.forEach(el => {
                el.querySelectorAll && el.querySelectorAll('input, select, textarea').forEach(field => {
                    const errors = validateField(field, form);
                    showError(field, errors);
                    if (errors.length) ok = false;
                });
                if (el.matches && el.matches('.checkbox-group[data-min-select], .checkbox-group[data-max-select]')) {
                    const error = validateCheckboxGroup(el);
                    showGroupError(el, error);
                    if (error) ok = false;
                }
            });
            if (!ok) {
                const first = form.querySelector('.wtf-invalid');
                if (first && first.focus) first.focus();
            }
            return ok;
        }

        function goNext() {
            if (!validateScreen()) return;
            const n = nextLive(current, 1);
            if (n !== -1) show(n, true);
        }
        function goPrev() {
            const p = nextLive(current, -1);
            if (p !== -1) show(p, true);
        }

        prevBtn.addEventListener('click', goPrev);
        nextBtn.addEventListener('click', goNext);

        // Enter moves on from a short text field instead of submitting
        form.addEventListener('keydown', e => {
            if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
            if (e.target.tagName !== 'INPUT') return;
            e.preventDefault();
            if (nextLive(current, 1) === -1) form.requestSubmit ? form.requestSubmit() : submitBtn.click();
            else goNext();
        });

        // Opt-in (auto-advance: true): picking a single-choice answer moves on by itself
        let autoTimer = null;
        if (form.dataset.autoAdvance === 'true') form.addEventListener('change', e => {
            const t = e.target;
            if (t.type !== 'radio' || current < 0) return;
            const q = screens[current].question;
            if (!q || !q.contains(t)) return;
            if (t.hasAttribute('data-other-toggle')) return; // "Other" needs typing first
            if (nextLive(current, 1) === -1) return;
            clearTimeout(autoTimer);
            autoTimer = setTimeout(() => { if (screens[current].question === q) goNext(); }, 350);
        });

        // Before the final submit, make sure the last screen is valid
        form.addEventListener('submit', e => {
            if (current >= 0 && !validateScreen()) { e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);

        // For editors: show the screen that holds a given element
        form.wtfShowElement = el => {
            const i = screens.findIndex(s => s.items.some(item => item === el || item.contains(el)));
            if (i !== -1) show(i, false);
            return i !== -1;
        };

        show(nextLive(-1, 1) === -1 ? 0 : nextLive(-1, 1), false);
    }

    // Initialize validation on a form
    function initValidation(form) {
        // Prevent double-initialization
        if (form.dataset.wtfValidation === 'initialized') {
            return;
        }
        form.dataset.wtfValidation = 'initialized';

        const fields = form.querySelectorAll('input, select, textarea');

        fields.forEach(field => {
            field.addEventListener('blur', () => {
                const errors = validateField(field, form);
                showError(field, errors);
            });

            field.addEventListener('focus', () => {
                field.classList.remove('wtf-invalid');
                const existing = field.parentNode.querySelector('.wtf-error');
                if (existing) existing.remove();
            });
        });

        // Add live validation for checkbox groups
        const checkboxGroups = form.querySelectorAll('.checkbox-group[data-min-select], .checkbox-group[data-max-select]');
        checkboxGroups.forEach(group => {
            const checkboxes = group.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(cb => {
                cb.addEventListener('change', () => {
                    const error = validateCheckboxGroup(group);
                    showGroupError(group, error);
                });
            });
        });

        // Handle "Other" option toggles
        initOtherOptions(form);

        // Skip logic and shuffled options
        initShuffle(form);
        initConditions(form);

        // One question per screen, or multi-step navigation
        if (form.dataset.layout === 'one-at-a-time') {
            initOneAtATime(form);
        } else if (form.classList.contains('wtf-multistep')) {
            initMultiStep(form);
        }

        form.addEventListener('submit', function(e) {
            e.preventDefault();
            e.stopPropagation();

            let hasErrors = false;

            // Query fields fresh at submit time
            const currentFields = this.querySelectorAll('input, select, textarea');

            currentFields.forEach(field => {
                const errors = validateField(field, this);
                showError(field, errors);
                if (errors.length > 0) hasErrors = true;
            });

            // Validate checkbox groups with selection limits
            const groups = this.querySelectorAll('.checkbox-group[data-min-select], .checkbox-group[data-max-select]');
            groups.forEach(group => {
                if (isHiddenByCondition(group)) return;
                const error = validateCheckboxGroup(group);
                showGroupError(group, error);
                if (error) hasErrors = true;
            });

            if (hasErrors) {
                const firstInvalid = this.querySelector('.wtf-invalid');
                if (firstInvalid) firstInvalid.focus();
            } else {
                const split = this.dataset.wtfSplit === 'true';
                const buckets = split ? collectBuckets(this) : null;
                // Dispatch custom event for successful validation.
                // For split forms, call event.preventDefault() to send the buckets yourself.
                const proceed = this.dispatchEvent(new CustomEvent('wtf:validated', {
                    bubbles: true,
                    cancelable: split,
                    detail: { buckets }
                }));
                if (split && proceed) {
                    const form = this;
                    const btns = form.querySelectorAll('button[type="submit"]');
                    btns.forEach(b => { b.disabled = true; });
                    sendBuckets(form, buckets)
                        .then(() => {
                            form.dispatchEvent(new CustomEvent('wtf:submitted', { bubbles: true, detail: { buckets } }));
                            showThanks(form);
                        })
                        .catch(err => {
                            console.error('WTF: sending failed', err);
                            btns.forEach(b => { b.disabled = false; });
                        });
                }
            }
        });

        form.setAttribute('novalidate', 'true');
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('form').forEach(initValidation);
    });

    window.WTFValidation = { init: initValidation, validateField, updateConditions, collectBuckets };

})();
