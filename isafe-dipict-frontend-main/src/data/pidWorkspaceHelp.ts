/** Short help for P&ID sidebar + repository overview (micro “info” popovers). */
export const PID_WORKSPACE_HELP_SECTIONS: { title: string; bullets: string[] }[] = [
  {
    title: 'Sidebar — P&ID list',
    bullets: [
      'Each row is one uploaded drawing. Click it to expand or hide the links under that file.',
      'Choose Component Summary to open the workspace: the diagram, bounding boxes, and analysis for that P&ID.',
    ],
  },
  {
    title: 'P&ID Repository table',
    bullets: [
      'Tags, Status, and Verification summarize each drawing in the main row.',
      'Use expand (+) on a row for full Tags, Description, Comment, and Verification status.',
      'Open Workspace goes to the same place as Component Summary in the sidebar.',
    ],
  },
]
