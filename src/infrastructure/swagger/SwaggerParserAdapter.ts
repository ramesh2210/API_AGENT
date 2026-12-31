import * as yaml from 'js-yaml';

/**
 * SwaggerParserAdapter
 *
 * Small adapter that accepts a raw spec string (JSON or YAML) and returns
 * the parsed JavaScript object. Keeps parser concerns isolated so the
 * application can switch parser libraries later without changing use-cases.
 */
export class SwaggerParserAdapter {
  /**
   * Parse a spec content string (JSON or YAML) and return the parsed object.
   * Throws a useful error if parsing fails.
   */
  static async parse(content: string): Promise<any> {
    if (!content || typeof content !== 'string') {
      throw new Error('Spec content must be a non-empty string');
    }

    const trimmed = content.trim();

    // Quick JSON heuristic
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return JSON.parse(trimmed);
      } catch (jsonErr: any) {
        // Fall through to try YAML parse which can also parse JSON
      }
    }

    try {
      const doc = yaml.load(trimmed);
      return doc;
    } catch (yamlErr: any) {
      // Provide a combined error to help debugging
      throw new Error(
        `Failed to parse spec as JSON or YAML: ${yamlErr?.message || String(yamlErr)}`
      );
    }
  }

  /**
   * Convenience wrapper that accepts Buffer and converts to string.
   */
  static async parseBuffer(buf: Buffer): Promise<any> {
    return this.parse(buf.toString('utf8'));
  }
}

export default SwaggerParserAdapter;
