Feature: Fullscreen comment editor

  A user can resize Jira's existing Edit Comment dialog without losing their draft.
  Jira still handles saving and cancelling the edit in both sizes.

  # Run on the issue page. Repeat on the board only if the release includes it
  # after confirming that Jira uses the same dialog on both surfaces.

  Background:
    Given I can edit a comment with the text "Original comment"

  @SC-FULLSCREEN-1
  Scenario: Resize a Text draft and save it from the standard dialog
    When I open the comment for editing
    Then the comment editor is in its standard size
    When I switch the comment editor to "Text" mode
    And I change the comment draft to "Updated Text comment"
    And I click "Expand" button
    Then the comment editor is in fullscreen
    And the comment editor is in "Text" mode
    And the comment draft contains "Updated Text comment"
    When I click "Collapse" button
    Then the comment editor is in its standard size
    And the comment draft contains "Updated Text comment"
    When I save the comment
    Then I see "Updated Text comment" as the saved comment

  @SC-FULLSCREEN-2
  Scenario: Save a Visual draft without leaving fullscreen
    When I open the comment for editing
    And I switch the comment editor to "Visual" mode
    And I change the comment draft to "Updated Visual comment"
    And I click "Expand" button
    Then the comment editor is in fullscreen
    And the comment editor is in "Visual" mode
    And the comment draft contains "Updated Visual comment"
    When I save the comment
    Then the comment editor is closed
    And I see "Updated Visual comment" as the saved comment
    And I can scroll the issue page
    And focus returns to the edit action for the comment

  @SC-FULLSCREEN-3
  Scenario: Escape from the Text editor collapses without closing
    When I open the comment for editing
    And I switch the comment editor to "Text" mode
    And I change the comment draft to "Unsaved Text comment"
    And I click "Expand" button
    And I focus the comment text
    And I press Escape
    Then the comment editor is in its standard size
    And the comment draft contains "Unsaved Text comment"
    When I press Escape again
    Then the editor and draft behave as they do after Escape in Jira without the enhancement

  @SC-FULLSCREEN-4
  Scenario: Escape from the Visual editor collapses without losing the draft
    When I open the comment for editing
    And I switch the comment editor to "Visual" mode
    And I change the comment draft to "Unsaved Visual comment"
    And I click "Expand" button
    And I focus the comment text
    And I press Escape
    Then the comment editor is in its standard size
    And the comment editor is in "Visual" mode
    And the comment draft contains "Unsaved Visual comment"

  @SC-FULLSCREEN-5
  Scenario: Cancel in fullscreen and reopen at the standard size
    When I open the comment for editing
    And I change the comment draft to "Unsaved comment"
    And I click "Expand" button
    And I cancel editing the comment
    Then the comment editor is closed
    And I see "Original comment" as the saved comment
    And I can scroll the issue page
    And focus returns to the edit action for the comment
    When I open the comment for editing
    Then the comment editor is in its standard size
    And the comment draft contains "Original comment"

  @SC-FULLSCREEN-6
  Scenario: Resize using only the keyboard and cancel in the standard dialog
    When I open the comment for editing
    And I change the comment draft to "Unsaved keyboard comment"
    And I move keyboard focus to the "Expand" button
    And I press Enter
    Then the comment editor is in fullscreen
    When I move keyboard focus to the "Collapse" button
    And I press Space
    Then the comment editor is in its standard size
    When I cancel editing the comment
    Then the comment editor is closed
    And I see "Original comment" as the saved comment
