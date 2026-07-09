/**
 * JrTimer Core Mechanic
 */
class Timer {
    constructor(displayElement, decimalElement) {
        this.display = displayElement;
        this.decimalDisplay = decimalElement;
        this.startTime = 0;
        this.running = false;
        this.interval = null;
        this.onStop = null;
    }

    start() {
        this.startTime = Date.now();
        this.running = true;
        this.update();

        const tick = () => {
            if (this.running) {
                this.update();
                requestAnimationFrame(tick);
            }
        };
        requestAnimationFrame(tick);
    }

    stop() {
        this.running = false;
        this.update(); // Final update
        if (this.onStop) this.onStop(this.getElapsedTime());
    }

    getElapsedTime() {
        return (Date.now() - this.startTime) / 1000;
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

        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 100);

        // Pad with leading zeros
        const secStr = sec.toString().padStart(2, '0');
        const minStr = min > 0 ? min + ':' : '';
        const msStr = ms.toString().padStart(2, '0');

        this.display.textContent = minStr + secStr;
        if (this.decimalDisplay) this.decimalDisplay.textContent = '.' + msStr;
    }

    reset() {
        this.display.textContent = "00:00";
        if (this.decimalDisplay) this.decimalDisplay.textContent = ".00";
    }
}

window.JrTimer = Timer;
