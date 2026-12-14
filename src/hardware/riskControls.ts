export const riskControls=[
  {
    "id": "H01",
    "hazard": "False normal results",
    "control": "Independent controls",
    "sr": "SR-07"
  },
  {
    "id": "H02",
    "hazard": "False high results",
    "control": "Independent controls",
    "sr": "SR-08"
  },
  {
    "id": "H03",
    "hazard": "Incorrect classification thresholds",
    "control": "Boundary tests",
    "sr": "SR-09"
  },
  {
    "id": "H04",
    "hazard": "Invalid fasting interpretation",
    "control": "Require hours",
    "sr": "SR-06"
  },
  {
    "id": "H05",
    "hazard": "Optical saturation",
    "control": "Reject clipping",
    "sr": "SR-03"
  },
  {
    "id": "H06",
    "hazard": "Strip misidentification",
    "control": "Check strip ID",
    "sr": "SR-03"
  },
  {
    "id": "H07",
    "hazard": "Wrong calibration",
    "control": "Match version",
    "sr": "SR-05"
  },
  {
    "id": "H08",
    "hazard": "Corrupted calibration",
    "control": "Verify CRC",
    "sr": "SR-05"
  },
  {
    "id": "H09",
    "hazard": "Invalid reaction timing",
    "control": "Window gate",
    "sr": "SR-01"
  },
  {
    "id": "H10",
    "hazard": "Stale measurements",
    "control": "Monotonic timestamps",
    "sr": "SR-12"
  },
  {
    "id": "H11",
    "hazard": "Corrupted packets",
    "control": "CRC and length",
    "sr": "SR-12"
  },
  {
    "id": "H12",
    "hazard": "Interrupted communication",
    "control": "Atomic transfer",
    "sr": "SR-12"
  },
  {
    "id": "H13",
    "hazard": "Incorrect displayed units",
    "control": "Unit check",
    "sr": "SR-09"
  },
  {
    "id": "H14",
    "hazard": "Missing disclaimers",
    "control": "Screening disclaimer",
    "sr": "SR-11"
  },
  {
    "id": "H15",
    "hazard": "Unverified diagnostic claims",
    "control": "Copy review",
    "sr": "SR-10"
  },
  {
    "id": "H16",
    "hazard": "Unauthorized data access",
    "control": "Role check",
    "sr": "SR-12"
  },
  {
    "id": "H17",
    "hazard": "Evidence manipulation",
    "control": "Digest and review",
    "sr": "SR-12"
  },
  {
    "id": "H18",
    "hazard": "Incorrect release approval",
    "control": "Hard release block",
    "sr": "SR-12"
  },
  {
    "id": "H19",
    "hazard": "Software and firmware version mismatch",
    "control": "Revision checks",
    "sr": "SR-12"
  }
];
