/** The caller turns a refusal into its own message. */
export type Verdict<Evidence, Reason extends string, Skipped extends string = never> =
  | { readonly outcome: "proceed"; readonly evidence: Evidence }
  | ([Skipped] extends [never] ? never : { readonly outcome: "skip"; readonly reason: Skipped })
  | ([Reason] extends [never]
      ? never
      : {
          readonly outcome: "refuse";
          readonly reason: Reason;
          readonly reconcile: string | undefined;
        });
