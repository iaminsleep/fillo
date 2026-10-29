

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilloInstanceProvider, type FilloInstance } from "./instance";
import { useHostSubjects } from "./useHostSubjects";

const switched = vi.fn();
vi.mock("./useSubjectSwitch", () => ({
  useSubjectSwitch: () => switched,
}));

function Editor() {
  useHostSubjects();
  return null;
}

function mount(instance: Partial<FilloInstance>) {
  switched.mockClear();
  return render(
    <FilloInstanceProvider
      value={
        {
          root: document,
          controller: { current: null },
          access: "full",
          subjects: {},
          subjectLabels: {},
          embedded: true,
          ...instance,
        } as FilloInstance
      }
    >
      <Editor />
    </FilloInstanceProvider>,
  );
}

describe("following the host to a record", () => {
  it("carries the host's own word for it", () => {
    mount({ subjects: { client: "stu_7" }, subjectLabels: { client: "James Carter" } });

    expect(switched).toHaveBeenCalledWith("client", "stu_7", "James Carter");
  });

  it("Leaves the label empty when unavailable", () => {
    mount({ subjects: { client: "stu_7" } });

    expect(switched).toHaveBeenCalledWith("client", "stu_7", null);
  });

  it("Skips missing record kinds", () => {
    mount({ subjects: { client: "" } });

    expect(switched).not.toHaveBeenCalled();
  });
});
