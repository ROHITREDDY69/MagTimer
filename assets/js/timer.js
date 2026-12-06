/**
 * MagTimer Core Mechanic — v2.5.0 Modernized Edition
 * High-precision performance timing engine with millisecond accuracy.
 */
class Timer {
    constructor(displayElement, decimalElement) {
        this.display = displayElement;
        this.decimalDisplay = decimalElement;
        this.startTime = 0;
        this.perfStartTime = 0;
        this.running = false;
        this.hideRunning = false;
        this.precision = 2; // 2 or 3 decimals
        this.animFrameId = null;
        this.onStop = null;
    }

    start() {
        this.startTime = Date.now();
        this.perfStartTime = performance.now();
        this.running = true;
        this.update();

        const tick = () => {
            if (this.running) {
                this.update();
                this.animFrameId = requestAnimationFrame(tick);
            }
        };
        this.animFrameId = requestAnimationFrame(tick);
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        const elapsed = this.getElapsedTime();
        this.render(elapsed);
        if (this.onStop) this.onStop(elapsed);
    }

    getElapsedTime() {
        if (!this.running && this.perfStartTime === 0) return 0;
        const nowPerf = performance.now();
        return Math.max(0, (nowPerf - this.perfStartTime) / 1000);
    }

    update() {
        const elapsed = this.getElapsedTime();
        this.render(elapsed);
    }

    render(seconds) {
        if (this.running && this.hideRunning) {
            this.display.textContent = "Solving...";
            this.display.classList.add('timer-solving');
            if (this.decimalDisplay) this.decimalDisplay.style.display = 'none';
            return;
        }

        this.display.classList.remove('timer-solving');
        if (this.decimalDisplay) this.decimalDisplay.style.display = '';

        const formatted = Timer.formatTimeParts(seconds, this.precision);
        this.display.textContent = formatted.main;
        if (this.decimalDisplay) {
            this.decimalDisplay.textContent = formatted.decimal;
        }
    }

    reset() {
        this.running = false;
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        this.startTime = 0;
        this.perfStartTime = 0;
        this.display.textContent = "00:00";
        if (this.decimalDisplay) {
            this.decimalDisplay.textContent = this.precision === 3 ? ".000" : ".00";
        }
    }

    static formatTimeParts(seconds, precision = 2) {
        if (seconds == null || isNaN(seconds) || seconds < 0) {
            return { main: "00:00", decimal: precision === 3 ? ".000" : ".00" };
        }

        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        const fraction = seconds % 1;

        let msStr = "";
        if (precision === 3) {
            const ms = Math.floor(fraction * 1000);
            msStr = '.' + ms.toString().padStart(3, '0');
        } else {
            const ms = Math.floor(fraction * 100);
            msStr = '.' + ms.toString().padStart(2, '0');
        }

        const secStr = min > 0 ? sec.toString().padStart(2, '0') : sec.toString();
        const minStr = min > 0 ? min + ':' : '';

        return {
            main: minStr + secStr,
            decimal: msStr
        };
    }

    static formatTime(seconds, precision = 2) {
        const parts = Timer.formatTimeParts(seconds, precision);
        return parts.main + parts.decimal;
    }
}

window.MagTimer = Timer;

