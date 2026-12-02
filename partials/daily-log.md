---
title: Daily log rule
variables:
  - name: LOG_FILE
    desc: where the run log is appended (private value)
    private: true
---
Log: append one line to {{LOG_FILE}} with the time (with time zone), what was done, the result, and anything left pending.
