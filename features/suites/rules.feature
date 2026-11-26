Feature: rules

  The rules lifted from game-rules.js into app/src/Rules.lex.tex by uothree: 16 functions lifted, and
  12 things carried, each listed with its reason in frontier.toml.

  @RUL-01 @build
  Scenario: Every assertion the rules file makes about its lifted functions holds
    Given the rules model in app/src/Rules.lex.tex
    When prism-code check has Lean's kernel decide every theorem RUL-01 names
    Then each of the 16 assertions is true of the model's own definitions

  @RUL-02 @build
  Scenario: The float model gives the IEEE 754 result on each fixed case it states
    Given the float model in app/src/Float.lex.tex, lifted from float/float.js
    When prism-code check has Lean's kernel decide every theorem RUL-02 names
    Then each case, 0.1 + 0.2 among them, gives the bit pattern IEEE 754 binary64 gives
