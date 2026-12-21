'use client';
import { Amplify } from 'aws-amplify';
import outputs from '../../amplify_outputs.json';

// Configure once, at module load, before any child uses Amplify.
Amplify.configure(outputs);

export default function AmplifyConfig() {
  return null;
}
