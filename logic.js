class TuringMachine {
    constructor() {
        this.tape = [];
        this.headIndex = 0;
        this.state = "0";
        this.stepCount = 0;
        this.emptySymbol = "_";
        this.rules = new Map();
        this.isActive = false;
        this.timerId = null;
        this.tickMs = 280;
    }

    readCell() {
        if (this.headIndex < 0 || this.headIndex >= this.tape.length) {
            return this.emptySymbol;
        }
        return this.tape[this.headIndex] || this.emptySymbol;
    }

    setCell(symbol) {
        while (this.headIndex >= this.tape.length) {
            this.tape.push(this.emptySymbol);
        }
        if (this.headIndex < 0) {
            this.tape.unshift(...Array(-this.headIndex).fill(this.emptySymbol));
            this.headIndex = 0;
        }
        this.tape[this.headIndex] = symbol;
    }

    shiftHead(direction) {
        const moves = { r: 1, l: -1 };
        if (direction in moves) {
            this.headIndex += moves[direction];
        }
    }

    loadTransitions(source) {
        this.rules.clear();
        for (const rawLine of source.split("\n")) {
            const line = rawLine.trim();
            if (!line || /^[;/]/.test(line)) continue;

            const tokens = line.split(/\s+/).filter(Boolean);
            if (tokens.length < 5) continue;

            const [fromState, readSym, writeSym, moveDir, toState] = tokens;
            const ruleKey = `${fromState.trim()}|${readSym.trim()}`;
            this.rules.set(ruleKey, {
                write: writeSym.trim(),
                dir: moveDir.toLowerCase().trim(),
                next: toState.trim()
            });
        }
    }

    isHalted() {
        return this.state.toLowerCase().startsWith("halt");
    }

    drawTape(container) {
        const windowStart = Math.max(0, this.headIndex - 30);
        const windowEnd = this.headIndex + 35;
        const cells = [];

        for (let i = windowStart - 5; i < windowEnd + 5; i++) {
            const symbol =
                i < 0 || i >= this.tape.length
                    ? this.emptySymbol
                    : this.tape[i] || this.emptySymbol;
            const classes = ["cell"];
            if (i === this.headIndex) classes.push("head");
            cells.push(`<span class="${classes.join(" ")}">${symbol}</span>`);
        }

        container.innerHTML = cells.join("");
        const headEl = container.querySelector(".head");
        if (headEl) {
            headEl.scrollIntoView({ behavior: "smooth", inline: "center" });
        }
    }

    executeStep(ui) {
        if (this.isHalted()) return;

        const current = this.readCell();
        const ruleKey = `${this.state}|${current}`;

        if (!this.rules.has(ruleKey)) {
            ui.log.textContent = `Нет правила для ${this.state} + '${current}' → остановка`;
            this.stop();
            return;
        }

        const rule = this.rules.get(ruleKey);
        this.setCell(rule.write);
        this.shiftHead(rule.dir);
        this.state = rule.next;
        this.stepCount++;

        this.refreshView(ui);

        if (this.isHalted()) {
            ui.log.textContent = `Остановилась в состоянии ${this.state} за ${this.stepCount} шагов`;
            this.stop();
        }
    }

    refreshView(ui) {
        this.drawTape(ui.tape);
        ui.stateLabel.textContent = this.state;
        ui.stepsLabel.textContent = this.stepCount;
    }

    initialize(ui) {
        this.stop();
        this.loadTransitions(ui.program.value);

        const raw = ui.input.value.trim();
        const marker = raw.indexOf("*");
        const content = raw.replace("*", "");
        this.tape = content ? content.split("") : [this.emptySymbol];
        this.headIndex = marker === -1 ? 0 : marker;
        if (this.tape.length === 0) this.tape = [this.emptySymbol];

        this.state = "0";
        this.stepCount = 0;
        ui.log.textContent = "";
        this.refreshView(ui);
    }

    start(ui) {
        if (this.isActive) return;
        this.isActive = true;
        this.timerId = setInterval(() => {
            if (this.isActive) this.executeStep(ui);
        }, this.tickMs);
    }

    stop() {
        this.isActive = false;
        if (this.timerId !== null) {
            clearInterval(this.timerId);
            this.timerId = null;
        }
    }
}

const PRESETS = {
    1: {
        program: `0 1 1 r 0
0 _ 1 * halt`,
        input: "111",
        label: "+1 к унарному числу",
        description: "Добавляет 1 к унарному числу на ленте (цепочка единиц)."
    },
    2: {
        program: `0 1 _ r 0
0 _ _ * halt`,
        input: "11111",
        label: "Очистить ленту",
        description: "Заменяет все символы на пустые ячейки (_)."
    },
    3: {
        program: `0 0 1 r 0
0 1 0 r 0
0 _ _ * halt`,
        input: "10101",
        label: "Инверсия 0↔1",
        description: "Меняет каждый 0 на 1 и каждый 1 на 0."
    },
    4: {
        program: `0 0 0 r 0
0 1 _ r 1
0 _ _ * halt-reject

1 0 0 r 1
1 1 _ * halt-reject
1 _ _ * halt-accept`,
        input: "10",
        label: "Степень двойки",
        description: "Проверяет, является ли унарное число степенью двойки (halt-accept / halt-reject)."
    }
};

const CUSTOM_TEMPLATE = `; Ваша программа — по одной строке на правило
; состояние  читаем  пишем  l|r|*  следующее_состояние

0 1 1 r 0
0 _ 1 * halt
`;

const machine = new TuringMachine();

function getUI() {
    return {
        program: document.getElementById("program"),
        input: document.getElementById("input"),
        tape: document.getElementById("tape"),
        stateLabel: document.getElementById("currentState"),
        stepsLabel: document.getElementById("steps"),
        log: document.getElementById("log")
    };
}

function showPresetInfo(id) {
    const preset = PRESETS[id];
    const box = document.getElementById("preset-info");
    if (!preset || !box) return;
    box.innerHTML = `
        <strong>${preset.label}</strong>
        <p>${preset.description}</p>
        <p class="preset-meta">Лента: <code>${preset.input}</code></p>
    `;
}

function applyPreset(id) {
    const preset = PRESETS[id];
    if (!preset) return;
    const ui = getUI();
    ui.program.value = preset.program;
    ui.input.value = preset.input;
    showPresetInfo(id);
    document.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.classList.toggle("selected", Number(btn.dataset.preset) === id);
    });
    machine.initialize(ui);
}

function switchTab(name) {
    const isPresets = name === "presets";

    document.querySelectorAll(".tab").forEach((tab) => {
        const active = tab.dataset.tab === name;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
        const active = panel.id === `panel-${name}`;
        panel.classList.toggle("active", active);
        panel.hidden = !active;
    });

    if (!isPresets) {
        const ui = getUI();
        if (!ui.program.value.trim()) {
            ui.program.value = CUSTOM_TEMPLATE;
        }
    }
}

function bindControls() {
    const ui = getUI();

    document.querySelectorAll(".tab").forEach((tab) => {
        tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    });

    document.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.addEventListener("click", () => applyPreset(Number(btn.dataset.preset)));
    });

    document.getElementById("btn-init").addEventListener("click", () => machine.initialize(ui));
    document.getElementById("btn-step").addEventListener("click", () => machine.executeStep(ui));
    document.getElementById("btn-run").addEventListener("click", () => machine.start(ui));
    document.getElementById("btn-pause").addEventListener("click", () => machine.stop());
}

window.addEventListener("load", () => {
    bindControls();
    applyPreset(1);
});
