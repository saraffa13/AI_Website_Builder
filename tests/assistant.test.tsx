// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { Assistant } from "@/editor/Assistant";
import { generate } from "@/server/ai";
vi.mock("@/server/ai", () => ({
  generate: vi.fn(async () => ({ error: "Retry" })),
}));
test("switching providers clears credentials and submits the selected model", async () => {
  const { unmount } = render(
    <Assistant
      codex={false}
      serverAI={false}
      prompt="Build a page"
      write={vi.fn()}
      apply={vi.fn()}
    />,
  );
  expect(screen.queryByText(/Codex/)).toBeNull();
  expect((screen.getByLabelText("Provider") as HTMLSelectElement).value).toBe(
    "Gemma",
  );
  expect(
    (screen.getByText("Generate page") as HTMLButtonElement).disabled,
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Provider"), {
    target: { value: "OpenAI" },
  });
  fireEvent.change(screen.getByLabelText("OpenAI API key"), {
    target: { value: "old-key" },
  });
  fireEvent.change(screen.getByLabelText("Provider"), {
    target: { value: "Gemini" },
  });
  const key = screen.getByLabelText("Gemini API key") as HTMLInputElement;
  expect(key.value).toBe("");
  expect(key.type).toBe("password");
  fireEvent.change(key, { target: { value: "new-key" } });
  fireEvent.change(screen.getByLabelText("Model ID"), {
    target: { value: "custom-model" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ember" }));
  fireEvent.click(screen.getByText("Generate page"));
  await screen.findByRole("alert");
  expect(generate).toHaveBeenCalledWith(
    "Build a page",
    {
      provider: "Gemini",
      apiKey: "new-key",
      model: "custom-model",
    },
    "Ember",
  );
  unmount();
});
test("shared Gemma defaults ahead of local Codex without a key field", () => {
  const { unmount } = render(
    <Assistant
      codex
      serverAI="Gemma"
      prompt="Build a page"
      write={vi.fn()}
      apply={vi.fn()}
    />,
  );
  expect((screen.getByLabelText("Provider") as HTMLSelectElement).value).toBe(
    "Gemma",
  );
  expect(screen.queryByLabelText(/API key/)).toBeNull();
  expect(
    (screen.getByText("Generate page") as HTMLButtonElement).disabled,
  ).toBe(false);
  unmount();
});
