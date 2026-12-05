/* Optional annotated screenshots and walkthrough steps for editorial explainers.
 * Populate EXPLAINER_SCREENS and EXPLAINER_STEPS when using <div class="stepper" data-steps="walkthrough"></div>. */

globalThis.EXPLAINER_SCREENS = {
  /* Example:
  "example-screen": {
    image: "images/example.png",
    width: 1280,
    height: 720,
    title: "Screen title",
    regions: [
      {
        id: "region-1",
        label: "Key control",
        x: 120,
        y: 80,
        w: 320,
        h: 64,
        note: "Explain what this control does.",
        map: "system/api",
        code: "src/server/routes.ts",
      },
    ],
  },
  */
};

globalThis.EXPLAINER_STEPS = {
  /* Example:
  walkthrough: [
    {
      title: "Step 1: Send the request",
      text: "Describe what happens on screen and why it matters.",
      shot: "example-screen",
      region: "region-1",
      map: "system/api",
    },
  ],
  */
};
