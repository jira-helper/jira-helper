/// <reference types="cypress" />
import { defineFeature } from 'cypress/support/bdd-runner';
import 'cypress/support/gherkin-steps/common';
import featureText from '../../../../.agents/tasks/comment-editor-fullscreen/comment-editor-fullscreen.feature?raw';
import './comment-editor-fullscreen.steps';

defineFeature(featureText);
