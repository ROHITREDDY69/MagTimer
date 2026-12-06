/**
 * MagTimer Settings Logic with Background Themes
 */
window.toggleMobileNav = function () {
    const nav = document.getElementById('mobile-nav');
    const overlay = document.getElementById('mobile-nav-overlay');
    if (nav && overlay) {
        nav.classList.toggle('-translate-x-full');
        overlay.classList.toggle('hidden');
    }
};

// Theme Classes
const BG_THEMES = ['theme-sakura', 'theme-ocean', 'theme-sunset', 'theme-lavender', 'theme-mint', 'theme-fire', 'theme-ice', 'theme-midnight', 'theme-neon'];

// Apply background theme globally (VTimerPro-style direct className approach)
window.applyBgTheme = function (theme) {
    // VTimerPro sets: document.body.className = `min-h-screen theme-${theme}`;
    // For WordPress, we need to preserve overflow-hidden if present
    const hasOverflow = document.body.classList.contains('overflow-hidden');

    // Build the class string
    let classes = 'min-h-screen';
    if (hasOverflow) {
        classes += ' overflow-hidden';
    }
    // Validate theme against known list to prevent class injection
    const validTheme = BG_THEMES.includes(`theme-${theme}`);
    if (theme && theme !== 'none' && validTheme) {
        classes += ` theme-${theme}`;
    }

    // Apply directly to body className (same as VTimerPro)
    document.body.className = classes;
};

// Apply color theme globally
window.applyTheme = function (theme) {
    if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
    } else if (theme === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
    } else {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }
};

// Apply saved settings on page load (all pages)
// Uses multiple strategies to ensure body exists
(function applyThemeOnLoad() {
    function doApply() {
        const settings = JSON.parse(localStorage.getItem('MagTimer_settings') || '{}');
        if (settings.theme) window.applyTheme(settings.theme);

        // Default to sakura if not set
        const bgTheme = (settings.bgTheme) ? settings.bgTheme : 'sakura';
        window.applyBgTheme(bgTheme);

        if (window.applyLanguage) {
            window.applyLanguage(settings.language || 'en');
        }
    }

    // If body exists, apply immediately
    if (document.body) {
        doApply();
    } else if (document.readyState === 'loading') {
        // DOM not ready, wait for it
        document.addEventListener('DOMContentLoaded', doApply);
    } else {
        // Use requestAnimationFrame as fallback
        requestAnimationFrame(doApply);
    }
})();

function initSettings() {
    const themeInputs = document.querySelectorAll('input[name="theme"]');
    const bgThemeInputs = document.querySelectorAll('input[name="bgTheme"]');

    // Load Settings
    const settings = JSON.parse(localStorage.getItem('MagTimer_settings') || '{"language": "en", "theme": "light", "bgTheme": "sakura", "holdDelay": 300, "inspection": true, "wcaVoice": true, "resultVoice": true, "hideRunning": false, "stackmatEnabled": false}');

    // One-time migration: force-enable inspection/voice for all existing users
    // whose old localStorage had these wrongly defaulted to false.
    if (!settings.settingsVersion) {
        settings.inspection      = true;
        settings.wcaVoice        = true;
        settings.resultVoice     = true;
        settings.settingsVersion = 1;
        localStorage.setItem('MagTimer_settings', JSON.stringify(settings));
    }

    // Theme Mode Logic
    const currentTheme = settings.theme || 'light';
    if (themeInputs.length > 0) {
        const activeThemeInput = document.querySelector(`input[name="theme"][value="${currentTheme}"]`);
        if (activeThemeInput) activeThemeInput.checked = true;

        themeInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                updateSetting('theme', e.target.value);
                window.applyTheme(e.target.value);
            });
        });
    }

    // Background Theme Logic
    const currentBgTheme = settings.bgTheme || 'sakura';
    if (bgThemeInputs.length > 0) {
        const activeBgThemeInput = document.querySelector(`input[name="bgTheme"][value="${currentBgTheme}"]`);
        if (activeBgThemeInput) activeBgThemeInput.checked = true;

        bgThemeInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                updateSetting('bgTheme', e.target.value);
                window.applyBgTheme(e.target.value);
            });
        });
    }

    // Timer Settings
    const holdDelaySelect = document.getElementById('hold-delay');
    if (holdDelaySelect) {
        holdDelaySelect.value = settings.holdDelay || 300;
        holdDelaySelect.addEventListener('change', (e) => {
            updateSetting('holdDelay', parseInt(e.target.value));
        });
    }

    const inspectionToggle = document.getElementById('inspection-toggle');
    if (inspectionToggle) {
        inspectionToggle.checked = !!settings.inspection;
        inspectionToggle.addEventListener('change', (e) => {
            updateSetting('inspection', e.target.checked);
        });
    }

    const hideRunningToggle = document.getElementById('hide-running');
    if (hideRunningToggle) {
        hideRunningToggle.checked = !!settings.hideRunning;
        hideRunningToggle.addEventListener('change', (e) => {
            updateSetting('hideRunning', e.target.checked);
        });
    }

    const manualInputToggle = document.getElementById('manual-input-toggle');
    if (manualInputToggle) {
        manualInputToggle.checked = !!settings.manualInput;
        manualInputToggle.addEventListener('change', (e) => {
            updateSetting('manualInput', e.target.checked);
        });
    }

    // Advanced Tools
    const wcaVoiceToggle = document.getElementById('wca-voice-toggle');
    if (wcaVoiceToggle) {
        wcaVoiceToggle.checked = !!settings.wcaVoice;
        wcaVoiceToggle.addEventListener('change', (e) => {
            updateSetting('wcaVoice', e.target.checked);
        });
    }

    const resultVoiceToggle = document.getElementById('result-voice-toggle');
    if (resultVoiceToggle) {
        resultVoiceToggle.checked = !!settings.resultVoice;
        resultVoiceToggle.addEventListener('change', (e) => {
            updateSetting('resultVoice', e.target.checked);
        });
    }

    const stackmatEnabledToggle = document.getElementById('stackmat-enabled-toggle');
    if (stackmatEnabledToggle) {
        stackmatEnabledToggle.checked = !!settings.stackmatEnabled;
        stackmatEnabledToggle.addEventListener('change', (e) => {
            updateSetting('stackmatEnabled', e.target.checked);
        });
    }

    // Scramble Size (default 100%)
    const scrambleSizeDisplay = document.getElementById('scramble-size-display');
    if (!settings.scrambleSize) settings.scrambleSize = 100;
    if (scrambleSizeDisplay) scrambleSizeDisplay.textContent = settings.scrambleSize + '%';

    // Global function for size buttons
    window.changeScrambleSize = function (delta) {
        let currentSize = settings.scrambleSize || 100;
        currentSize += delta * 10; // +/- 10% per click
        if (currentSize < 50) currentSize = 50;
        if (currentSize > 200) currentSize = 200;
        updateSetting('scrambleSize', currentSize);

        const display = document.getElementById('scramble-size-display');
        if (display) display.textContent = currentSize + '%';

        // Apply immediately
        const scrambleEl = document.getElementById('scramble-display');
        if (scrambleEl) {
            scrambleEl.style.fontSize = currentSize + '%';
        }
    };

    function updateSetting(key, value) {
        settings[key] = value;
        localStorage.setItem('MagTimer_settings', JSON.stringify(settings));
        window.dispatchEvent(new Event('settingsUpdated'));
    }



    const clearBtn = document.getElementById('clear-data');
    if (clearBtn) {
        clearBtn.addEventListener('click', async () => {
            const confirmMsg = window.getI18n ? window.getI18n('confirm_clear') : "Warning: Are you sure you want to clear all solve data?";
            if (confirm(confirmMsg)) {
                // Clear both IndexedDB AND localStorage so no data survives
                if (window.JrDB) {
                    await window.JrDB.clearAll();
                } else {
                    localStorage.removeItem('MagTimer_solves');
                    localStorage.removeItem('MagTimer_db_migrated');
                }
                alert(window.getI18n ? window.getI18n('data_cleared') : "All data cleared");
                location.reload();
            }
        });
    }

    // Initial Apply
    window.applyTheme(currentTheme);
    window.applyBgTheme(currentBgTheme);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSettings);
} else {
    initSettings();
}
