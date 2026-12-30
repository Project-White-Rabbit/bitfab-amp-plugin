import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
    captureAmpAgentEnd: vi.fn(),
    captureAmpAgentStart: vi.fn(() => Promise.resolve()),
    captureAmpSessionStart: vi.fn(() => Promise.resolve()),
    captureAmpBitfabToolCall: vi.fn(() => Promise.resolve()),
    collectSessionStartMessages: vi.fn(() => Promise.resolve([])),
}));
vi.mock("bitfab-plugin-lib", async (importOriginal) => ({
    ...(await importOriginal()),
    ...mocks,
}));
async function registeredHandlers() {
    vi.resetModules();
    const { default: bitfab } = await import("./plugin.js");
    const handlers = new Map();
    const amp = {
        logger: { log: vi.fn() },
        helpers: {
            isPluginUINotAvailableError: () => false,
            shellCommandFromToolCall: (event) => event.tool === "Bash" && typeof event.input.cmd === "string"
                ? { command: event.input.cmd }
                : null,
        },
        on: (event, handler) => {
            handlers.set(event, handler);
            return { dispose: vi.fn() };
        },
        registerTool: vi.fn(),
        registerSkill: vi.fn(() => Promise.resolve({ dispose: vi.fn() })),
    };
    await bitfab(amp);
    return handlers;
}
describe("Amp event handlers", () => {
    it("waits for the turn's upload before the turn ends", async () => {
        let finishUpload;
        mocks.captureAmpAgentEnd.mockImplementationOnce(() => new Promise((resolve) => {
            finishUpload = resolve;
        }));
        const handlers = await registeredHandlers();
        const agentEnd = handlers.get("agent.end");
        expect(agentEnd).toBeDefined();
        let settled = false;
        const pending = Promise.resolve(agentEnd?.({ thread: { id: "T-1" }, messages: [] })).then(() => {
            settled = true;
        });
        await Promise.resolve();
        expect(settled).toBe(false);
        finishUpload?.();
        await pending;
        expect(settled).toBe(true);
    });
    it("subscribes to the events capture needs", async () => {
        const handlers = await registeredHandlers();
        expect([...handlers.keys()].sort()).toEqual([
            "agent.end",
            "agent.start",
            "session.start",
            "tool.call",
        ]);
    });
});
describe("usage guide", () => {
    it("adds the usage guide to the first turn of each thread only", async () => {
        const handlers = await registeredHandlers();
        const agentStart = handlers.get("agent.start");
        const turn = (threadId) => agentStart?.({ thread: { id: threadId }, message: "hi", id: "M-1" });
        const firstTurn = turn("T-1");
        const secondTurn = turn("T-1");
        const otherThread = turn("T-2");
        expect(firstTurn.message?.content).toContain("bitfab-run-scenarios --registry <registry-path>");
        expect(firstTurn.message?.content).toContain("https://docs.bitfab.ai/setup.md");
        expect(secondTurn.message).toBeUndefined();
        expect(otherThread.message?.content).toContain("--resume <experiment-id>");
    });
});
describe("session start notices", () => {
    it("shows the update notice once, not on every thread switch", async () => {
        mocks.collectSessionStartMessages.mockResolvedValue([
            "[Bitfab] Update available: v1 → v2.",
        ]);
        const notify = vi.fn((_message) => Promise.resolve());
        const handlers = await registeredHandlers();
        const sessionStart = handlers.get("session.start");
        const ctx = { ui: { notify } };
        sessionStart?.({ thread: { id: "T-1" } }, ctx);
        sessionStart?.({ thread: { id: "T-2" } }, ctx);
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify.mock.calls[0][0]).toContain("Update available");
    });
    it("says nothing when there is no notice to show", async () => {
        mocks.collectSessionStartMessages.mockResolvedValue([]);
        const notify = vi.fn((_message) => Promise.resolve());
        const handlers = await registeredHandlers();
        handlers.get("session.start")?.({ thread: { id: "T-3" } }, { ui: { notify } });
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(notify).not.toHaveBeenCalled();
    });
});
describe("scenario run tagging", () => {
    async function toolCall(tool, input) {
        const handlers = await registeredHandlers();
        return handlers.get("tool.call")?.({
            toolUseID: "toolu_1",
            tool,
            input,
            thread: { id: "T-0f3c" },
        });
    }
    it.skipIf(process.platform === "win32")("exports the thread id before a scenario runner command under either name", async () => {
        for (const command of ["bitfab-replay", "bitfab-run-scenarios"]) {
            expect(await toolCall("Bash", {
                cmd: `pnpm exec ${command} --registry r.ts summarize`,
                cwd: "/repo",
            })).toEqual({
                action: "modify",
                input: {
                    cmd: `export AGENT_SESSION_ID='T-0f3c'; pnpm exec ${command} --registry r.ts summarize`,
                    cwd: "/repo",
                },
            });
        }
    });
    it("lets other shell commands run unchanged", async () => {
        expect(await toolCall("Bash", { cmd: "pnpm test" })).toEqual({
            action: "allow",
        });
    });
    it("lets tools that are not shell commands run unchanged", async () => {
        expect(await toolCall("Read", { path: "bitfab-replay.ts" })).toEqual({
            action: "allow",
        });
    });
});
