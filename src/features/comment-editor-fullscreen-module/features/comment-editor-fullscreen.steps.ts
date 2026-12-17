import { Given, Then, When } from 'cypress/support/bdd-runner';
import { mountJiraCommentDialog } from './jiraCommentDialogFixture';

const dialog = () => cy.get('#edit-comment');
const button = (label: string) => cy.contains('button', label);
const editorSurface = (field: HTMLElement) =>
  field instanceof field.ownerDocument.defaultView!.HTMLIFrameElement ? field.contentDocument?.body : field;

const editor = () =>
  dialog()
    .find('textarea, iframe')
    .should($fields => {
      expect($fields).to.have.length(1);
      const surface = editorSurface($fields[0]);
      expect(surface && (surface.tagName === 'TEXTAREA' || surface.isContentEditable)).to.eq(true);
    })
    .then(([field]) => Cypress.$<HTMLElement>(editorSurface(field)!));

Given('I can edit a comment with the text {string}', mountJiraCommentDialog);
When('I open the comment for editing', () => button('Edit comment').click());
When('I switch the comment editor to {string} mode', (mode: string) => button(mode).click());
When('I change the comment draft to {string}', (text: string) => editor().clear().type(text));
When('I focus the comment text', () => editor().focus());
When('I save the comment', () => button('Save comment').click());
When('I cancel editing the comment', () => button('Cancel editing').click());
When('I move keyboard focus to the {string} button', (label: string) => button(label).focus());
When('I press Escape', () => cy.press(Cypress.Keyboard.Keys.ESC));
When('I press Escape again', () => cy.press(Cypress.Keyboard.Keys.ESC));
When('I press Enter', () => cy.focused().type('{enter}'));
When('I press Space', () => cy.focused().type(' '));

Then('the comment editor is in its standard size', () => {
  dialog()
    .should('be.visible')
    .should($el => {
      const el = $el[0];
      expect(el.getBoundingClientRect().width).to.be.lessThan(el.ownerDocument.defaultView!.innerWidth * 0.6);
    });
  button('Expand').should('be.visible');
});
Then('the comment editor is in fullscreen', () => {
  dialog()
    .should('be.visible')
    .should($el => {
      const el = $el[0];
      const { width, height } = el.getBoundingClientRect();
      const view = el.ownerDocument.defaultView!;
      expect(width).to.be.greaterThan(view.innerWidth * 0.9);
      expect(height).to.be.greaterThan(view.innerHeight * 0.9);
    });
  button('Collapse').should('be.visible');
});
Then('the comment editor is in {string} mode', (mode: string) =>
  button(mode).should('have.attr', 'aria-pressed', 'true')
);
Then('the comment editor is closed', () => dialog().should('not.exist'));
Then('the comment draft contains {string}', (text: string) =>
  editor().should($el => {
    expect($el.is('textarea') ? $el.val() : $el.text()).to.contain(text);
  })
);
Then('I see {string} as the saved comment', (text: string) =>
  cy.get('[data-testid="saved-comment"]').should('have.text', text)
);
Then('focus returns to the edit action for the comment', () => button('Edit comment').should('be.focused'));
Then('I can scroll the issue page', () => {
  cy.get('body').should('not.have.css', 'overflow', 'hidden');
  cy.scrollTo('bottom');
  cy.window().its('scrollY').should('be.greaterThan', 0);
  cy.scrollTo('top');
});
Then('the editor and draft behave as they do after Escape in Jira without the enhancement', () => {
  // The host fixture dismisses its native dialog on Escape; live Jira is verified separately.
  dialog().should('not.exist');
  button('Edit comment').should('be.focused');
});
