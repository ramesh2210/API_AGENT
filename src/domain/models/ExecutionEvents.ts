/**
 * Execution Events - For real-time execution state communication
 * 
 * Used to communicate execution state changes between backend and frontend,
 * particularly for pausing execution to request user input for missing parameters.
 */

export type ExecutionEventType = 
  | 'execution-started'
  | 'execution-progress'
  | 'execution-paused-params-required'
  | 'execution-resumed'
  | 'execution-completed'
  | 'execution-failed';

export interface ExecutionEvent {
  runId: string;
  type: ExecutionEventType;
  timestamp: string;
  data?: any;
}

export interface ParamsRequiredEvent extends ExecutionEvent {
  type: 'execution-paused-params-required';
  data: {
    operationId: string;
    operationPath: string;
    operationSummary?: string;
    missingParams: {
      name: string;
      description?: string;
      llmSuggestion?: string;
      required: boolean;
    }[];
    testCaseId: string;
  };
}

export interface ParamsProvidedPayload {
  runId: string;
  testCaseId: string;
  pathParams: Record<string, string>;
}
