import { useEffect } from "react";
import { useFilloInstance } from "./instance";
import { subjectsKey } from "./subjects";
import { useSubjectSwitch } from "./useSubjectSwitch";

export function useHostSubjects(): void {
  const { subjects, subjectLabels } = useFilloInstance();
  const switchSubject = useSubjectSwitch();
  const key = subjectsKey(subjects);

  useEffect(() => {
    for (const [kind, id] of Object.entries(subjects)) {

      if (id) switchSubject(kind, id, subjectLabels[kind] ?? null);
    }
  }, [key, switchSubject]);
}
