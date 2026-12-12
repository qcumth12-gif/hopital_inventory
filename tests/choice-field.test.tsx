import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChoiceField } from "@/components/ChoiceField";
import { choiceOptions, DEFAULT_UNITS } from "@/lib/choice-options";

describe("choiceOptions", () => {
  it("lists values in use first, then the usual ones, each once", () => {
    expect(choiceOptions(["ม้วน", " กล่อง ", "กล่อง", "", undefined], ["ชิ้น", "กล่อง"])).toEqual(["กล่อง", "ม้วน", "ชิ้น"]);
  });
});

describe("ChoiceField", () => {
  const field = () => render(<form><ChoiceField label="หน่วยนับ" name="baseUnit" maxLength={50} options={DEFAULT_UNITS} /></form>);

  it("fills the field when a choice is tapped", () => {
    field();
    fireEvent.click(screen.getByRole("button", { name: "ขวด" }));
    expect(screen.getByLabelText("หน่วยนับ")).toHaveValue("ขวด");
    expect(screen.getByRole("button", { name: "ขวด" })).toHaveAttribute("aria-pressed", "true");
  });

  it("takes a new value typed in, and clears when the form resets", () => {
    const { container } = field();
    const input = screen.getByLabelText("หน่วยนับ");
    fireEvent.change(input, { target: { value: "ไวอัล" } });
    expect(input).toHaveValue("ไวอัล");
    expect(new FormData(container.querySelector("form")!).get("baseUnit")).toBe("ไวอัล");
    fireEvent.reset(container.querySelector("form")!);
    expect(input).toHaveValue("");
  });
});
