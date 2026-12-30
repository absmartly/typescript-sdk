import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Context } from "../context";
import { DefaultClient } from "../client";
import { DefaultContextPublisher } from "../publisher";
import { DefaultContextDataProvider } from "../provider";
import { hashUnit } from "../hashing";
import { SDK_VERSION } from "../version";
import { SDK } from "../sdk";
import { AbortError } from "../errors";
import type { PublishParams } from "../models";
import type { ContextPublisher, ContextDataProvider, SDKOptions } from "../interfaces";

function clone<T>(obj: T): T {
	return JSON.parse(JSON.stringify(obj));
}

describe("Context", () => {
	const contextParams = {
		units: {
			session_id: "e791e240fcd3df7d238cfc285f475e8152fcc0ec",
			user_id: 12317303,
		},
	};

	const publishUnits = Object.entries(contextParams.units).map((x) => ({ type: x[0], uid: hashUnit(x[1]) }));

	const units = {
		session_id: "e791e240fcd3df7d238cfc285f475e8152fcc0ec",
		user_id: "123456789",
		email: "bleh@absmartly.com",
	};

	const getContextResponse = {
		experiments: [
			{
				id: 1,
				name: "exp_test_ab",
				iteration: 1,
				unitType: "session_id",
				seedHi: 3603515,
				seedLo: 233373850,
				split: [0.5, 0.5],
				trafficSeedHi: 449867249,
				trafficSeedLo: 455443629,
				trafficSplit: [0.0, 1.0],
				fullOnVariant: 0,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"banner.border":1,"banner.size":"large"}' },
				],
				audience: null,
				audienceStrict: false,
				customFieldValues: null,
			},
			{
				id: 2,
				name: "exp_test_abc",
				iteration: 1,
				unitType: "session_id",
				seedHi: 55006150,
				seedLo: 47189152,
				split: [0.34, 0.33, 0.33],
				trafficSeedHi: 705671872,
				trafficSeedLo: 212903484,
				trafficSplit: [0.0, 1.0],
				fullOnVariant: 0,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"button.color":"blue"}' },
					{ name: "C", config: '{"button.color":"red"}' },
				],
				audience: "",
				audienceStrict: false,
				customFieldValues: [
					{ name: "country", value: "US,PT,ES,DE,FR", type: "string" },
					{ name: "json_object", value: '{"123":1,"456":0}', type: "json" },
					{ name: "json_array", value: '["hello", "world"]', type: "json" },
					{ name: "json_number", value: "123", type: "json" },
					{ name: "json_string", value: '"hello"', type: "json" },
					{ name: "json_boolean", value: "true", type: "json" },
					{ name: "json_null", value: "null", type: "json" },
					{ name: "json_invalid", value: "invalid", type: "json" },
				],
			},
			{
				id: 3,
				name: "exp_test_not_eligible",
				iteration: 1,
				unitType: "user_id",
				seedHi: 503266407,
				seedLo: 144942754,
				split: [0.34, 0.33, 0.33],
				trafficSeedHi: 87768905,
				trafficSeedLo: 511357582,
				trafficSplit: [0.99, 0.01],
				fullOnVariant: 0,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"card.width":"80%"}' },
					{ name: "C", config: '{"card.width":"75%"}' },
				],
				audience: "{}",
				audienceStrict: false,
				customFieldValues: null,
			},
			{
				id: 4,
				name: "exp_test_fullon",
				iteration: 1,
				unitType: "session_id",
				seedHi: 856061641,
				seedLo: 990838475,
				split: [0.25, 0.25, 0.25, 0.25],
				trafficSeedHi: 360868579,
				trafficSeedLo: 330937933,
				trafficSplit: [0.0, 1.0],
				fullOnVariant: 2,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"submit.color":"red","submit.shape":"circle"}' },
					{ name: "C", config: '{"submit.color":"blue","submit.shape":"rect"}' },
					{ name: "D", config: '{"submit.color":"green","submit.shape":"square"}' },
				],
				audience: "null",
				audienceStrict: false,
				customFieldValues: null,
			},
			{
				id: 5,
				name: "exp_test_custom_fields",
				iteration: 1,
				unitType: "session_id",
				seedHi: 9372617,
				seedLo: 121364805,
				split: [0.5, 0.5],
				trafficSeedHi: 318746944,
				trafficSeedLo: 359812364,
				trafficSplit: [0.0, 1.0],
				fullOnVariant: 0,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"submit.size":"sm"}' },
				],
				audience: null,
				audienceStrict: false,
				customFieldValues: [
					{ name: "country", value: "US,PT,ES", type: "string" },
					{ name: "languages", value: "en-US,en-GB,pt-PT,pt-BR,es-ES,es-MX", type: "string" },
					{ name: "text_field", value: "hello text", type: "text" },
					{ name: "string_field", value: "hello string", type: "string" },
					{ name: "number_field", value: "123", type: "number" },
					{ name: "boolean_field", value: "true", type: "boolean" },
					{ name: "false_boolean_field", value: "false", type: "boolean" },
					{ name: "invalid_type_field", value: "invalid", type: "invalid" },
				],
			},
		],
	};

	const refreshContextResponse = {
		...getContextResponse,
		experiments: [
			{
				id: 6,
				name: "exp_test_new",
				iteration: 2,
				unitType: "session_id",
				seedHi: 934590467,
				seedLo: 714771373,
				split: [0.5, 0.5],
				trafficSeedHi: 940553836,
				trafficSeedLo: 270705624,
				trafficSplit: [0.0, 1.0],
				fullOnVariant: 1,
				applications: [{ name: "website" }],
				variants: [
					{ name: "A", config: null },
					{ name: "B", config: '{"show-modal":true}' },
				],
				audience: null,
				audienceStrict: false,
				customFieldValues: null,
			},
			...getContextResponse.experiments,
		],
	};

	const audienceContextResponse = {
		...getContextResponse,
		experiments: getContextResponse.experiments.map((x) => {
			if (x.name === "exp_test_ab") {
				return {
					...x,
					audience: JSON.stringify({
						filter: [{ gte: [{ var: "age" }, { value: 20 }] }],
					}),
				};
			}
			return x;
		}),
	};

	const audienceStrictContextResponse = {
		...audienceContextResponse,
		experiments: audienceContextResponse.experiments.map((x) => {
			if (x.name === "exp_test_ab") {
				return {
					...x,
					audienceStrict: true,
					variants: x.variants.map((v) => {
						if (v.name === "A") {
							return { name: "A", config: '{"banner.size":"tiny"}' };
						}
						return v;
					}),
				};
			}
			return x;
		}),
	};

	const expectedVariants: Record<string, number> = {
		exp_test_ab: 1,
		exp_test_abc: 2,
		exp_test_not_eligible: 0,
		exp_test_fullon: 2,
		exp_test_new: 1,
		exp_test_custom_fields: 1,
	};

	const lowestIdConflictingKeyContextResponse = {
		...getContextResponse,
		experiments: getContextResponse.experiments.map((e) => {
			if (e.name === "exp_test_ab") {
				return {
					...e,
					id: 99,
					variants: e.variants.map((v, i) => {
						if (i === expectedVariants[e.name]) {
							return { ...v, config: JSON.stringify({ icon: "arrow" }) };
						}
						return v;
					}),
				};
			}
			if (e.name === "exp_test_abc") {
				return {
					...e,
					id: 1,
					variants: e.variants.map((v, i) => {
						if (i === expectedVariants[e.name]) {
							return { ...v, config: JSON.stringify({ icon: "circle" }) };
						}
						return v;
					}),
				};
			}
			return e;
		}),
	};

	const disjointedContextResponse = {
		...getContextResponse,
		experiments: getContextResponse.experiments.map((exp) => {
			if (exp.name === "exp_test_ab") {
				return {
					...exp,
					audienceStrict: true,
					audience: JSON.stringify({
						filter: [{ gte: [{ var: "age" }, { value: 20 }] }],
					}),
					variants: exp.variants.map((v, i) => {
						if (i === expectedVariants[exp.name]) {
							return { ...v, config: JSON.stringify({ icon: "arrow" }) };
						}
						return v;
					}),
				};
			}
			if (exp.name === "exp_test_abc") {
				return {
					...exp,
					audienceStrict: true,
					audience: JSON.stringify({
						filter: [{ lt: [{ var: "age" }, { value: 20 }] }],
					}),
					variants: exp.variants.map((variant, i) => {
						if (i === expectedVariants[exp.name]) {
							return { ...variant, config: JSON.stringify({ icon: "circle" }) };
						}
						return variant;
					}),
				};
			}
			return exp;
		}),
	};

	const expectedVariables: Record<string, unknown> = {
		"banner.border": 1,
		"banner.size": "large",
		"button.color": "red",
		"submit.color": "blue",
		"submit.shape": "rect",
		"show-modal": true,
		"submit.size": "sm",
	};

	const variableExperiments: Record<string, string[]> = {
		"banner.border": ["exp_test_ab"],
		"banner.size": ["exp_test_ab"],
		"button.color": ["exp_test_abc"],
		"card.width": ["exp_test_not_eligible"],
		"submit.color": ["exp_test_fullon"],
		"submit.shape": ["exp_test_fullon"],
		"submit.size": ["exp_test_custom_fields"],
		"show-modal": ["exp_test_new"],
	};

	const defaultEventLogger = vi.fn();

	const publisher = {
		publish: vi.fn(),
	} as unknown as ContextPublisher & { publish: ReturnType<typeof vi.fn> };

	const provider = {
		getContextData: vi.fn(),
	} as unknown as ContextDataProvider & { getContextData: ReturnType<typeof vi.fn> };

	const client = {
		getAgent: vi.fn().mockReturnValue("absmartly-javascript-sdk"),
		getApplication: vi.fn().mockReturnValue({ name: "website", version: 0 }),
		getEnvironment: vi.fn().mockReturnValue("production"),
	};

	const sdk = {
		getContextPublisher: vi.fn().mockReturnValue(publisher),
		getContextDataProvider: vi.fn().mockReturnValue(provider),
		getClient: vi.fn().mockReturnValue(client),
		getEventLogger: vi.fn().mockReturnValue(defaultEventLogger),
	};

	const contextOptions = {
		publishDelay: -1,
		refreshPeriod: 0,
	};

	const timeOrigin = 1611141535729;

	beforeEach(() => {
		vi.spyOn(Date, "now").mockImplementation(() => timeOrigin);
		vi.clearAllMocks();
		sdk.getContextPublisher.mockReturnValue(publisher);
		sdk.getContextDataProvider.mockReturnValue(provider);
		sdk.getClient.mockReturnValue(client);
		sdk.getEventLogger.mockReturnValue(defaultEventLogger);
		client.getAgent.mockReturnValue("absmartly-javascript-sdk");
		client.getApplication.mockReturnValue({ name: "website", version: 0 });
		client.getEnvironment.mockReturnValue("production");
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe("Context", () => {
		it("should be ready with data", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.isReady()).toEqual(true);
			expect(context.isFailed()).toEqual(false);

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.data()).toStrictEqual(getContextResponse);
			expect(context.eventLogger()).toBe(defaultEventLogger);
			expect(context.provider()).toBe(provider);
			expect(context.publisher()).toBe(publisher);
		});

		it("should use custom publisher, dataProvider and eventLogger", async () => {
			const customPublisher = { publish: vi.fn() } as unknown as ContextPublisher;
			const customDataProvider = { getContextData: vi.fn() } as unknown as ContextDataProvider;
			const customEventLogger = vi.fn();

			const context = new Context(
				sdk,
				{
					...contextOptions,
					publisher: customPublisher,
					dataProvider: customDataProvider,
					eventLogger: customEventLogger,
				},
				contextParams,
				getContextResponse as any
			);
			expect(context.isReady()).toEqual(true);
			expect(context.isFailed()).toEqual(false);

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.data()).toStrictEqual(getContextResponse);
			expect(context.eventLogger()).toBe(customEventLogger);
			expect(context.provider()).toBe(customDataProvider);
			expect(context.publisher()).toBe(customPublisher);
		});

		it("should become ready and call handler", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.data()).toStrictEqual(getContextResponse);
			expect(context.eventLogger()).toBe(defaultEventLogger);
			expect(context.provider()).toBe(provider);
			expect(context.publisher()).toBe(publisher);
		});

		it("should become ready and failed, and call handler on failure", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject("bad request error text") as any);
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.isFailed()).toEqual(true);
			expect(context.data()).toStrictEqual({});
			expect(context.eventLogger()).toBe(defaultEventLogger);
			expect(context.provider()).toBe(provider);
			expect(context.publisher()).toBe(publisher);
		});

		it("ready() should resolve true even when context fails", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject(new Error("network error")) as any);
			const result = await context.ready();
			expect(result).toBe(true);
			expect(context.isFailed()).toBe(true);
			expect(context.isReady()).toBe(true);
		});

		it("should return control variant (0) for all experiments after failure", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject(new Error("server error")) as any);
			await context.ready();
			expect(context.isFailed()).toBe(true);

			expect(context.treatment("exp_test_ab")).toBe(0);
			expect(context.treatment("exp_test_abc")).toBe(0);
			expect(context.treatment("any_unknown_experiment")).toBe(0);
			expect(context.peek("exp_test_ab")).toBe(0);
		});

		it("ready() should resolve true on success", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			const result = await context.ready();
			expect(result).toBe(true);
			expect(context.isFailed()).toBe(false);
		});

		it("should call event logger on error", async () => {
			defaultEventLogger.mockClear();

			const context = new Context(sdk, contextOptions, contextParams, Promise.reject("bad request error text") as any);
			await context.ready();
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "error", "bad request error text");
		});

		it("should call event logger on success", async () => {
			defaultEventLogger.mockClear();

			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			await context.ready();
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "ready", getContextResponse);
		});

		it("should call event logger on pre-fetched experiment data", async () => {
			defaultEventLogger.mockClear();

			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			await context.ready();
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "ready", getContextResponse);
		});

		it("should throw when not ready", () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);

			expect(() => context.data()).toThrow();
			expect(() => context.treatment("test")).toThrow();
			expect(() => context.peek("test")).toThrow();
			expect(() => context.experiments()).toThrow();
			expect(() => context.variableKeys()).toThrow();
			expect(() => context.variableValue("a", "17")).toThrow();
			expect(() => context.peekVariableValue("a", "17")).toThrow();
		});

		it("should load experiment data", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			expect(context.experiments()).toEqual(getContextResponse.experiments.map((x) => x.name));
			for (const experiment of getContextResponse.experiments) {
				expect(context.peek(experiment.name)).toEqual(expectedVariants[experiment.name]);
				expect(context.treatment(experiment.name)).toEqual(expectedVariants[experiment.name]);
			}
			expect(context.data()).toEqual(getContextResponse);
		});
	});

	describe("unit()", () => {
		it("should set a unit", () => {
			const context = new Context(sdk, contextOptions, { units: {} }, getContextResponse as any);

			context.units(units);

			for (const [key, value] of Object.entries(units)) {
				expect(context.getUnit(key)).toEqual(value);
			}

			expect(context.getUnits()).toEqual(units);
		});

		it("should throw on duplicate unit type set", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.isReady()).toEqual(true);

			expect(() => context.unit("session_id", "new_id")).toThrow();
			expect(() => context.unit("session_id", "e791e240fcd3df7d238cfc285f475e8152fcc0ec")).not.toThrow();
		});

		it("should throw on invalid uid", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.isReady()).toEqual(true);

			expect(() => context.unit("session_id", "")).toThrow();
			expect(() => context.unit("session_id", null as any)).toThrow();
			expect(() => context.unit("session_id", undefined as any)).toThrow();
			expect(() => context.unit("session_id", true as any)).toThrow();
			expect(() => context.unit("session_id", {} as any)).toThrow();
			expect(() => context.unit("session_id", [] as any)).toThrow();
		});

		it("should be callable before ready()", async () => {
			const context = new Context(sdk, contextOptions, { units: {} } as any, Promise.resolve(getContextResponse as any));

			context.units(contextParams.units);

			await context.ready();
			expect(context.isReady()).toEqual(true);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.unit("test", "test")).toThrow();

			await finalizePromise;

			expect(() => context.unit("test", "test")).toThrow();
		});
	});

	describe("getAttribute()", () => {
		it("should get the last set attribute", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.attribute("attr1", "value1");
			context.attribute("attr1", "value2");

			expect(context.getAttribute("attr1")).toEqual("value2");
		});
	});

	describe("attribute()", () => {
		it("should set an attribute", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.attribute("attr1", "value1");
			context.attributes({
				attr2: "value2",
				attr3: 15,
			});

			expect(context.getAttribute("attr1")).toEqual("value1");
			expect(context.getAttributes()).toEqual({
				attr1: "value1",
				attr2: "value2",
				attr3: 15,
			});
		});

		it("should be callable before ready()", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);

			context.attribute("attr1", "value1");
			context.attributes({
				attr2: "value2",
				attr3: 3,
			});

			expect(context.getAttribute("attr1")).toEqual("value1");
			expect(context.getAttributes()).toEqual({
				attr1: "value1",
				attr2: "value2",
				attr3: 3,
			});

			await context.ready();
			expect(context.isReady()).toEqual(true);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
					attributes: [
						{ name: "attr1", setAt: 1611141535729, value: "value1" },
						{ name: "attr2", setAt: 1611141535729, value: "value2" },
						{ name: "attr3", setAt: 1611141535729, value: 3 },
					],
				},
				sdk,
				context,
				undefined
			);
		});
	});

	describe("refresh()", () => {
		it("should call client and load new data", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			await context.refresh();
			expect(provider.getContextData).toHaveBeenCalledTimes(1);
			expect(provider.getContextData).toHaveBeenCalledWith(sdk, undefined);

			expect(context.experiments()).toEqual(refreshContextResponse.experiments.map((x) => x.name));
			for (const experiment of refreshContextResponse.experiments) {
				expect(context.treatment(experiment.name)).toEqual(expectedVariants[experiment.name]);
			}
			expect(context.data()).toEqual(refreshContextResponse);
		});

		it("should pass through request options", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			await context.refresh({ timeout: 1234 } as any);
			expect(provider.getContextData).toHaveBeenCalledTimes(1);
			expect(provider.getContextData).toHaveBeenCalledWith(sdk, { timeout: 1234 });

			expect(context.experiments()).toEqual(refreshContextResponse.experiments.map((x) => x.name));
			for (const experiment of refreshContextResponse.experiments) {
				expect(context.treatment(experiment.name)).toEqual(expectedVariants[experiment.name]);
			}
			expect(context.data()).toEqual(refreshContextResponse);
		});

		it("should reject promise on error", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValueOnce(Promise.reject(new Error("test error")));

			await expect(context.refresh()).rejects.toThrow("test error");
		});

		it("should not re-queue exposures after refresh when not changed", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			await context.refresh();
			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			expect(provider.getContextData).toHaveBeenCalledTimes(1);
			expect(provider.getContextData).toHaveBeenCalledWith(sdk, undefined);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			for (const experiment of refreshContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(refreshContextResponse.experiments.length);
		});

		it("should not re-queue when not changed on audience mismatch", async () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(audienceStrictContextResponse));

			await context.refresh();
			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);
		});

		it("should not re-queue when not changed with override", async () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			context.override("exp_test_ab", 3);
			expect(context.treatment("exp_test_ab")).toEqual(3);
			expect(context.pending()).toEqual(1);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(audienceStrictContextResponse));

			await context.refresh();
			expect(context.treatment("exp_test_ab")).toEqual(3);
			expect(context.pending()).toEqual(1);
		});

		it("should not call client publish when failed", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject("bad request error text") as any);

			await context.ready();
			await context.refresh();
			expect(provider.getContextData).not.toHaveBeenCalled();
		});

		it("should call event logger when failed", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			await context.ready();
			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValueOnce(Promise.reject(new Error("test error")));

			defaultEventLogger.mockClear();
			await expect(context.refresh()).rejects.toThrow("test error");
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "error", expect.any(Error));
		});

		it("should call event logger on success", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValueOnce(Promise.resolve(refreshContextResponse));

			await context.ready();
			defaultEventLogger.mockClear();
			await context.refresh();
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "refresh", refreshContextResponse);
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.refresh()).toThrow();

			await finalizePromise;

			expect(() => context.refresh()).toThrow();
		});

		it("should keep overrides", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			context.override("not_found", 3);
			expect(context.peek("not_found")).toEqual(3);

			await context.refresh();
			expect(context.peek("not_found")).toEqual(3);
		});

		it("should keep custom assignments", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			context.customAssignment("exp_test_ab", 3);
			expect(context.peek("exp_test_ab")).toEqual(3);

			await context.refresh();
			expect(context.peek("exp_test_ab")).toEqual(3);
		});

		it("should pick up changes in experiment stopped", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_abc";

			expect(context.treatment(experimentName)).toEqual(expectedVariants[experimentName]);
			expect(context.pending()).toEqual(1);

			const stoppedRefreshContextResponse = clone(getContextResponse);
			stoppedRefreshContextResponse.experiments = stoppedRefreshContextResponse.experiments.filter(
				(x) => x.name !== experimentName
			);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(stoppedRefreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(0);
			expect(context.pending()).toEqual(2);
		});

		it("should pick up changes in experiment started", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_new";

			expect(context.treatment(experimentName)).toEqual(0);
			expect(context.pending()).toEqual(1);

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(refreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(1);
			expect(context.pending()).toEqual(2);
		});

		it("should pick up changes in experiment fullon", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_abc";

			expect(context.treatment(experimentName)).toEqual(expectedVariants[experimentName]);
			expect(context.pending()).toEqual(1);

			const fullOnRefreshContextResponse = clone(getContextResponse);
			for (const experiment of fullOnRefreshContextResponse.experiments) {
				if (experiment.name === experimentName) {
					expect(experiment.fullOnVariant).toEqual(0);
					experiment.fullOnVariant = 1;
					expect(expectedVariants[experimentName]).not.toEqual(experiment.fullOnVariant);
				}
			}

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(fullOnRefreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(1);
			expect(context.pending()).toEqual(2);
		});

		it("should pick up changes in experiment traffic split", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_not_eligible";

			expect(context.treatment(experimentName)).toEqual(expectedVariants[experimentName]);
			expect(context.pending()).toEqual(1);

			const scaledUpRefreshContextResponse = clone(getContextResponse);
			for (const experiment of scaledUpRefreshContextResponse.experiments) {
				if (experiment.name === experimentName) {
					experiment.trafficSplit = [0.0, 1.0];
				}
			}

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(scaledUpRefreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(2);
			expect(context.pending()).toEqual(2);
		});

		it("should pick up changes in experiment iteration", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_abc";

			expect(context.treatment(experimentName)).toEqual(expectedVariants[experimentName]);
			expect(context.pending()).toEqual(1);

			const iteratedRefreshContextResponse = clone(getContextResponse);
			for (const experiment of iteratedRefreshContextResponse.experiments) {
				if (experiment.name === experimentName) {
					experiment.iteration = 2;
					experiment.trafficSeedHi = 398724581;
					experiment.seedHi = 34737352;
				}
			}

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(iteratedRefreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(1);
			expect(context.pending()).toEqual(2);
		});

		it("should pick up changes in experiment id", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const experimentName = "exp_test_abc";

			expect(context.treatment(experimentName)).toEqual(expectedVariants[experimentName]);
			expect(context.pending()).toEqual(1);

			const iteratedRefreshContextResponse = clone(getContextResponse);
			for (const experiment of iteratedRefreshContextResponse.experiments) {
				if (experiment.name === experimentName) {
					experiment.id = 11;
					experiment.trafficSeedHi = 398724581;
					experiment.seedHi = 34737352;
				}
			}

			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(iteratedRefreshContextResponse));

			await context.refresh();
			expect(context.treatment(experimentName)).toEqual(1);
			expect(context.pending()).toEqual(2);
		});
	});

	describe("peek()", () => {
		it("should not queue exposures", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			for (const experiment of getContextResponse.experiments) {
				expect(context.peek(experiment.name)).toEqual(expectedVariants[experiment.name]);
			}

			expect(context.pending()).toEqual(0);
		});

		it("should return override variant", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			for (const experiment of getContextResponse.experiments) {
				context.override(experiment.name, expectedVariants[experiment.name] + 11);
			}
			context.override("not_found", 3);

			for (const experiment of getContextResponse.experiments) {
				expect(context.peek(experiment.name)).toEqual(expectedVariants[experiment.name] + 11);
			}

			expect(context.peek("not_found")).toEqual(3);
			expect(context.pending()).toEqual(0);
		});

		it("should return assigned variant on audience mismatch in non-strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceContextResponse as any);
			expect(context.peek("exp_test_ab")).toEqual(1);
		});

		it("should return control variant on audience mismatch in strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);
			expect(context.peek("exp_test_ab")).toEqual(0);
		});

		it("should re-evaluate audience expression when attributes change in strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			expect(context.peek("exp_test_ab")).toEqual(0);

			context.attribute("age", 25);

			expect(context.peek("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(0);
		});

		it("should re-evaluate audience expression when attributes change in non-strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceContextResponse as any);

			expect(context.peek("exp_test_ab")).toEqual(1);

			context.attribute("age", 25);

			expect(context.peek("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(0);
		});

		it("should not re-evaluate audience when no new attributes set", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			context.attribute("age", 15);

			expect(context.peek("exp_test_ab")).toEqual(0);
			expect(context.peek("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(0);
		});
	});

	describe("treatment()", () => {
		it("should queue exposures", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 2,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_abc",
							overridden: false,
							unit: "session_id",
							variant: 2,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 3,
							assigned: true,
							eligible: false,
							exposedAt: 1611141535729,
							name: "exp_test_not_eligible",
							overridden: false,
							unit: "user_id",
							variant: 0,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
						{
							id: 4,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_fullon",
							overridden: false,
							unit: "session_id",
							variant: 2,
							fullOn: true,
							custom: false,
							audienceMismatch: true,
						},
						{
							id: 5,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_custom_fields",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should queue exposures only once", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			for (const experiment of getContextResponse.experiments) {
				context.treatment(experiment.name);
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);
		});

		it("should call event logger", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			for (const experiment of getContextResponse.experiments) {
				defaultEventLogger.mockClear();
				context.treatment(experiment.name);
				expect(defaultEventLogger).toHaveBeenCalledTimes(1);
				expect(defaultEventLogger).toHaveBeenCalledWith(context, "exposure", {
					exposedAt: timeOrigin,
					eligible: experiment.name !== "exp_test_not_eligible",
					assigned: true,
					overridden: false,
					id: experiment.id,
					name: experiment.name,
					unit: experiment.unitType,
					variant: expectedVariants[experiment.name],
					fullOn: experiment.name === "exp_test_fullon",
					custom: false,
					audienceMismatch: experiment.name === "exp_test_not_eligible" || experiment.name === "exp_test_fullon",
				});
			}

			for (const experiment of getContextResponse.experiments) {
				defaultEventLogger.mockClear();
				context.treatment(experiment.name);
				expect(defaultEventLogger).not.toHaveBeenCalled();
			}
		});

		it("should queue exposure with base variant on unknown/stopped experiment", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.treatment("not_found")).toEqual(0);
			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 0,
							assigned: false,
							eligible: true,
							exposedAt: 1611141535729,
							name: "not_found",
							overridden: false,
							unit: null,
							variant: 0,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should queue exposure with audienceMatch true on audience match", async () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceContextResponse as any);
			context.attribute("age", 21);

			expect(context.treatment("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					attributes: [{ name: "age", setAt: 1611141535729, value: 21 }],
					exposures: [
						{
							id: 1,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should queue exposure with audienceMatch false on audience mismatch", async () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceContextResponse as any);

			expect(context.treatment("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should queue exposure with audienceMatch false and control variant on audience mismatch in strict mode", async () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							assigned: false,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: false,
							unit: "session_id",
							variant: 0,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should not re-queue exposure on unknown experiment", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			expect(context.pending()).toEqual(0);
			expect(context.treatment("not_found")).toEqual(0);
			expect(context.pending()).toEqual(1);
			expect(context.treatment("not_found")).toEqual(0);
			expect(context.pending()).toEqual(1);
		});

		it("should queue exposure with override variant", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.override("exp_test_ab", 5);
			context.override("not_found", 3);

			expect(context.treatment("exp_test_ab")).toEqual(5);
			expect(context.treatment("not_found")).toEqual(3);

			expect(context.pending()).toEqual(2);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							assigned: false,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: true,
							unit: "session_id",
							variant: 5,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 0,
							assigned: false,
							eligible: true,
							exposedAt: 1611141535729,
							name: "not_found",
							overridden: true,
							unit: null,
							variant: 3,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.treatment("exp_test_ab")).toThrow();

			await finalizePromise;

			expect(() => context.treatment("exp_test_ab")).toThrow();
		});

		it("should re-evaluate audience expression when attributes change in strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);

			context.attribute("age", 25);

			expect(context.treatment("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(2);
		});

		it("should re-evaluate audience expression when attributes change in non-strict mode", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceContextResponse as any);

			expect(context.treatment("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(1);

			context.attribute("age", 25);

			expect(context.treatment("exp_test_ab")).toEqual(1);
			expect(context.pending()).toEqual(2);
		});

		it("should not re-evaluate audience when no new attributes set", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			context.attribute("age", 15);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);
		});

		it("should not invalidate cache when audience result unchanged after attribute change", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);

			context.attribute("age", 15);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);

			context.attribute("age", 18);

			expect(context.treatment("exp_test_ab")).toEqual(0);
			expect(context.pending()).toEqual(1);
		});
	});

	describe("variableValue()", () => {
		it("should not return variable values when unassigned", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);
			expect(context.pending()).toEqual(0);
			expect(context.variableValue("banner.size", "17")).toEqual("17");
		});

		it("should return variable values when overridden", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);
			expect(context.pending()).toEqual(0);
			context.override("exp_test_ab", 0);
			expect(context.variableValue("banner.size", "17")).toEqual("tiny");
		});

		it("conflicting key disjoint audiences", () => {
			const context1 = new Context(sdk, contextOptions, contextParams, disjointedContextResponse as any);
			const context2 = new Context(sdk, contextOptions, contextParams, disjointedContextResponse as any);

			expect(context1.pending()).toEqual(0);
			expect(context2.pending()).toEqual(0);

			expect(expectedVariants["exp_test_ab"]).not.toEqual(0);
			expect(expectedVariants["exp_test_abc"]).not.toEqual(0);

			context1.attribute("age", 20);
			expect(context1.variableValue("icon", "square")).toEqual("arrow");

			context2.attribute("age", 19);
			expect(context2.variableValue("icon", "square")).toEqual("circle");
		});

		it("should queue exposures", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			const experiments = context.experiments()!;

			for (const [key, experimentNames] of Object.entries(variableExperiments)) {
				const experimentName = experimentNames[0];
				const actual = context.variableValue(key, "17");
				const eligible = experimentName !== "exp_test_not_eligible";

				if (eligible && experiments.indexOf(experimentName) !== -1) {
					expect(actual).toEqual(expectedVariables[key]);
				} else {
					expect(actual).toBe("17");
				}
			}

			expect(context.pending()).toEqual(getContextResponse.experiments.length);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_ab",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 2,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_abc",
							overridden: false,
							unit: "session_id",
							variant: 2,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 3,
							assigned: true,
							eligible: false,
							exposedAt: 1611141535729,
							name: "exp_test_not_eligible",
							overridden: false,
							unit: "user_id",
							variant: 0,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
						{
							id: 4,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_fullon",
							overridden: false,
							unit: "session_id",
							variant: 2,
							fullOn: true,
							custom: false,
							audienceMismatch: true,
						},
						{
							id: 5,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_custom_fields",
							overridden: false,
							unit: "session_id",
							variant: 1,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should return defaultValue on unknown variable", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);
			expect(context.variableValue("not.found", "17")).toBe("17");
		});
	});

	describe("peekVariableValue()", () => {
		it("should not return variable values when unassigned", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);
			expect(context.pending()).toEqual(0);
			expect(context.peekVariableValue("banner.size", "17")).toEqual("17");
		});

		it("should return variable values when overridden", () => {
			const context = new Context(sdk, contextOptions, contextParams, audienceStrictContextResponse as any);
			expect(context.pending()).toEqual(0);
			context.override("exp_test_ab", 0);
			expect(context.peekVariableValue("banner.size", "17")).toEqual("tiny");
		});

		it("conflicting key disjoint audiences", () => {
			const context1 = new Context(sdk, contextOptions, contextParams, disjointedContextResponse as any);
			const context2 = new Context(sdk, contextOptions, contextParams, disjointedContextResponse as any);

			expect(context1.pending()).toEqual(0);
			expect(context2.pending()).toEqual(0);

			context1.attribute("age", 20);
			expect(context1.peekVariableValue("icon", "square")).toEqual("arrow");

			context2.attribute("age", 19);
			expect(context2.peekVariableValue("icon", "square")).toEqual("circle");

			expect(context1.pending()).toEqual(0);
			expect(context2.pending()).toEqual(0);
		});

		it("should pick lowest experiment id on conflicting key", () => {
			const context = new Context(sdk, contextOptions, contextParams, lowestIdConflictingKeyContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(expectedVariants["exp_test_ab"]).not.toEqual(0);
			expect(expectedVariants["exp_test_abc"]).not.toEqual(0);

			expect(context.peekVariableValue("icon", "square")).toEqual("circle");
		});

		it("should not queue exposures", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			const experiments = context.experiments()!;

			for (const [key, experimentNames] of Object.entries(variableExperiments)) {
				const experimentName = experimentNames[0];
				const actual = context.peekVariableValue(key, "17");
				const eligible = experimentName !== "exp_test_not_eligible";

				if (eligible && experiments.indexOf(experimentName) !== -1) {
					expect(actual).toEqual(expectedVariables[key]);
				} else {
					expect(actual).toBe("17");
				}
			}

			expect(context.pending()).toEqual(0);
		});
	});

	describe("variableKeys()", () => {
		it("should return all active keys", () => {
			const context = new Context(sdk, contextOptions, contextParams, refreshContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.variableKeys()).toMatchObject(variableExperiments);
			expect(context.pending()).toEqual(0);
		});
	});

	describe("track()", () => {
		it("should queue goals", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.track("goal1", { amount: 125, hours: 245 });
			context.track("goal2", { tries: 7 });

			expect(context.pending()).toEqual(2);

			context.track("goal2", { tests: 12 });

			expect(context.pending()).toEqual(3);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					goals: [
						{ achievedAt: 1611141535729, name: "goal1", properties: { amount: 125, hours: 245 } },
						{ achievedAt: 1611141535729, name: "goal2", properties: { tries: 7 } },
						{ achievedAt: 1611141535729, name: "goal2", properties: { tests: 12 } },
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should call event logger", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			defaultEventLogger.mockClear();
			context.track("goal1", { amount: 125, hours: 245 });
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "goal", {
				achievedAt: timeOrigin,
				name: "goal1",
				properties: { amount: 125, hours: 245 },
			});
		});

		it("should not throw when goal property values are numbers or objects with number values", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(() => context.track("goal1", { test: { flt: 1.5, int: 2 } })).not.toThrowError();
			expect(() => context.track("goal1", { test: {} })).not.toThrowError();
			expect(() => context.track("goal1", { test: null })).not.toThrowError();

			expect(context.pending()).toEqual(3);
		});

		it("should not throw when goal properties is null or undefined", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(() => context.track("goal1")).not.toThrowError();
			expect(() => context.track("goal1", null as any)).not.toThrowError();
			expect(() => context.track("goal1", undefined)).not.toThrowError();

			expect(context.pending()).toEqual(3);
		});

		it("should throw when goal properties not object", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(() => context.track("goal1", 125.0 as any)).toThrowError("Goal 'goal1' properties must be of type object.");
			expect(() => context.track("goal1", true as any)).toThrowError("Goal 'goal1' properties must be of type object.");
			expect(() => context.track("goal1", "testy" as any)).toThrowError("Goal 'goal1' properties must be of type object.");
			expect(() => context.track("goal1", [] as any)).toThrowError("Goal 'goal1' properties must be of type object.");
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.track("payment", { amount: 125 })).toThrow();

			await finalizePromise;

			expect(() => context.track("payment", { amount: 125 })).toThrow();
		});

		it("should queue when not ready", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.pending()).toEqual(0);
			expect(context.isReady()).toEqual(false);

			context.track("goal1", { amount: 125 });

			expect(context.pending()).toEqual(1);
			expect(context.isReady()).toEqual(false);

			await context.ready();
			expect(context.pending()).toEqual(1);
		});
	});

	describe("publish()", () => {
		it("should not call client publish when queue is empty", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).not.toHaveBeenCalled();
		});

		it("should propagate client error message", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.track("goal1", { amount: 125 });

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.reject("test"));

			await expect(context.publish()).rejects.toEqual("test");
		});

		it("should call client publish", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");
			context.treatment("exp_test_not_eligible");

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 1);
			context.track("goal1", { amount: 125, hours: 245 });

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 2);
			context.attribute("attr1", "value1");

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 3);
			context.attributes({
				attr2: "value2",
				attr3: 3,
				attr4: 5.0,
				attr5: true,
				attr6: [1, 2, 3, 4],
				attr7: null,
				attr8: [],
				attr9: [null, 1, 2],
				attr10: ["one", null, "two"],
				attr11: [null, null],
			});

			expect(context.pending()).toEqual(3);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 3,
							name: "exp_test_not_eligible",
							unit: "user_id",
							exposedAt: 1611141535729,
							variant: 0,
							assigned: true,
							eligible: false,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
					],
					goals: [
						{
							name: "goal1",
							achievedAt: 1611141535730,
							properties: { amount: 125, hours: 245 },
						},
					],
					attributes: [
						{ name: "attr1", setAt: 1611141535731, value: "value1" },
						{ name: "attr2", setAt: 1611141535732, value: "value2" },
						{ name: "attr3", setAt: 1611141535732, value: 3 },
						{ name: "attr4", setAt: 1611141535732, value: 5.0 },
						{ name: "attr5", setAt: 1611141535732, value: true },
						{ name: "attr6", setAt: 1611141535732, value: [1, 2, 3, 4] },
						{ name: "attr7", setAt: 1611141535732, value: null },
						{ name: "attr8", setAt: 1611141535732, value: [] },
						{ name: "attr9", setAt: 1611141535732, value: [null, 1, 2] },
						{ name: "attr10", setAt: 1611141535732, value: ["one", null, "two"] },
						{ name: "attr11", setAt: 1611141535732, value: [null, null] },
					],
				},
				sdk,
				context,
				undefined
			);

			expect(context.pending()).toEqual(0);
		});

		it("should pass through request options", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.track("goal1", { amount: 125, hours: 245 });

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish({ timeout: 1234 } as any);
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					goals: [
						{
							name: "goal1",
							achievedAt: 1611141535729,
							properties: { amount: 125, hours: 245 },
						},
					],
				},
				sdk,
				context,
				{ timeout: 1234 }
			);

			expect(context.pending()).toEqual(0);
		});

		it("should call event logger on error", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.track("goal1", { amount: 125, hours: 245 });

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.reject("test error"));

			defaultEventLogger.mockClear();
			await expect(context.publish()).rejects.toEqual("test error");
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "error", "test error");
		});

		it("should call event logger on success", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.track("goal1", { amount: 125, hours: 245 });

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			defaultEventLogger.mockClear();
			await context.publish();
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "publish", {
				publishedAt: 1611141535829,
				units: publishUnits,
				hashed: true,
				sdkVersion: SDK_VERSION,
				goals: [
					{
						achievedAt: 1611141535729,
						name: "goal1",
						properties: { amount: 125, hours: 245 },
					},
				],
			});
		});

		it("should not call client publish when failed", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject("bad request error text") as any);
			await context.ready();
			context.treatment("exp_test_ab");

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 1);
			context.track("goal1", { amount: 125, hours: 245 });

			expect(context.pending()).toEqual(2);

			await context.publish();
			expect(publisher.publish).not.toHaveBeenCalled();
			expect(context.pending()).toEqual(0);
		});

		it("should reset internal queues and keep attributes overrides and custom assignments", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");
			context.track("goal1", { amount: 125, hours: 245 });
			context.attribute("attr1", "value1");

			context.override("not_found", 3);
			expect(context.treatment("not_found")).toEqual(3);

			context.customAssignment("exp_test_abc", 3);
			expect(context.treatment("exp_test_abc")).toEqual(3);

			expect(context.pending()).toEqual(4);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve({}));

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 0,
							name: "not_found",
							unit: null,
							exposedAt: 1611141535729,
							variant: 3,
							assigned: false,
							eligible: true,
							overridden: true,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 2,
							name: "exp_test_abc",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 3,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: true,
							audienceMismatch: false,
						},
					],
					goals: [
						{
							name: "goal1",
							achievedAt: 1611141535729,
							properties: { amount: 125, hours: 245 },
						},
					],
					attributes: [
						{ name: "attr1", setAt: 1611141535729, value: "value1" },
					],
				},
				sdk,
				context,
				undefined
			);

			expect(context.pending()).toEqual(0);

			(publisher.publish as ReturnType<typeof vi.fn>).mockClear();

			context.track("goal2", { test: 999 });

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					goals: [
						{
							name: "goal2",
							achievedAt: 1611141535829,
							properties: { test: 999 },
						},
					],
					attributes: [
						{ name: "attr1", setAt: 1611141535729, value: "value1" },
					],
				},
				sdk,
				context,
				undefined
			);

			expect(context.pending()).toEqual(0);

			expect(context.treatment("exp_test_abc")).toEqual(3);
			expect(context.treatment("not_found")).toEqual(3);

			expect(context.pending()).toEqual(0);
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.publish()).toThrow();

			await finalizePromise;

			expect(() => context.publish()).toThrow();
		});
	});

	describe("finalize()", () => {
		it("allows a custom publisher to read the context synchronously during finalize", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const values: unknown[] = [];
			publisher.publish.mockImplementationOnce(() => {
				values.push(context.peekVariableValue("discount", 3));
				return Promise.resolve();
			});
			context.track("first");
			await context.finalize();
			expect(values).toEqual([3]);
			expect(context.isFinalized()).toBe(true);
		});

		it("should not call client publish when queue is empty", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			expect(context.isFinalizing()).toEqual(false);

			await context.finalize();
			expect(publisher.publish).not.toHaveBeenCalled();
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should propagate client error message", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.reject("test"));

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await expect(finalizePromise).rejects.toEqual("test");
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);
		});

		it("should call client publish", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await finalizePromise;
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);

			expect(context.pending()).toEqual(0);
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should pass through request options", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			const finalizePromise = context.finalize({ timeout: 1234 } as any);

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await finalizePromise;
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 1,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				{ timeout: 1234 }
			);

			expect(context.pending()).toEqual(0);
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should call event logger on error", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.reject("test error"));

			defaultEventLogger.mockClear();
			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await expect(finalizePromise).rejects.toEqual("test error");
			expect(defaultEventLogger).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger).toHaveBeenCalledWith(context, "error", "test error");
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);
		});

		it("should call event logger on success", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			defaultEventLogger.mockClear();
			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await finalizePromise;
			expect(defaultEventLogger).toHaveBeenCalledTimes(2);
			expect(defaultEventLogger).toHaveBeenLastCalledWith(context, "finalize", undefined);
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should not call client publish when failed", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject("bad request error text") as any);
			await context.ready();
			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			expect(context.isFinalizing()).toEqual(false);

			await context.finalize();
			expect(publisher.publish).not.toHaveBeenCalled();
			expect(context.pending()).toEqual(0);
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should return current promise when called twice", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			const firstPromise = context.finalize();
			const secondPromise = context.finalize();

			expect(secondPromise).toBe(firstPromise);

			expect(context.isFinalizing()).toEqual(true);
			expect(context.isFinalized()).toEqual(false);

			await secondPromise;

			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);
		});

		it("should return completed promise when already finalized", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);

			context.treatment("exp_test_ab");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.finalize();
			expect(context.isFinalizing()).toEqual(false);
			expect(context.isFinalized()).toEqual(true);

			await context.finalize();
		});
	});

	describe("override()", () => {
		it("should be callable before ready()", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);

			context.override("exp_test_ab", 1);
			context.overrides({
				exp_test_ab: 2,
				exp_test_abc: 2,
				not_found: 3,
			});

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.data()).toStrictEqual(getContextResponse);

			context.treatment("exp_test_ab");
			context.treatment("exp_test_abc");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 2,
							assigned: false,
							eligible: true,
							overridden: true,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
						{
							id: 2,
							name: "exp_test_abc",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 2,
							assigned: false,
							eligible: true,
							overridden: true,
							fullOn: false,
							custom: false,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});
	});

	describe("customAssignment()", () => {
		it("should override natural assignment and set custom flag", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.customAssignment("exp_test_abc", 11);

			expect(context.pending()).toEqual(0);

			context.treatment("exp_test_abc");

			expect(context.pending()).toEqual(1);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 2,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_abc",
							overridden: false,
							unit: "session_id",
							variant: 11,
							fullOn: false,
							custom: true,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should not override full-on or non-eligible assignment", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			context.customAssignment("exp_test_not_eligible", 11);
			context.customAssignment("exp_test_fullon", 11);

			expect(context.pending()).toEqual(0);

			context.treatment("exp_test_not_eligible");
			context.treatment("exp_test_fullon");

			expect(context.pending()).toEqual(2);

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535729,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 3,
							assigned: true,
							eligible: false,
							exposedAt: 1611141535729,
							name: "exp_test_not_eligible",
							overridden: false,
							unit: "user_id",
							variant: 0,
							fullOn: false,
							custom: false,
							audienceMismatch: true,
						},
						{
							id: 4,
							assigned: true,
							eligible: true,
							exposedAt: 1611141535729,
							name: "exp_test_fullon",
							overridden: false,
							unit: "session_id",
							variant: 2,
							fullOn: true,
							custom: false,
							audienceMismatch: true,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should be callable before ready()", async () => {
			const context = new Context(sdk, contextOptions, contextParams, Promise.resolve(getContextResponse as any));
			expect(context.isReady()).toEqual(false);
			expect(context.isFailed()).toEqual(false);
			expect(context.isFinalized()).toEqual(false);

			context.customAssignment("exp_test_ab", 1);
			context.customAssignments({
				exp_test_ab: 2,
				exp_test_abc: 2,
				not_found: 3,
			});

			await context.ready();
			expect(context.isReady()).toEqual(true);
			expect(context.data()).toStrictEqual(getContextResponse);

			context.treatment("exp_test_ab");
			context.treatment("exp_test_abc");

			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin + 100);

			await context.publish();
			expect(publisher.publish).toHaveBeenCalledTimes(1);
			expect(publisher.publish).toHaveBeenCalledWith(
				{
					publishedAt: 1611141535829,
					units: publishUnits,
					hashed: true,
					sdkVersion: SDK_VERSION,
					exposures: [
						{
							id: 1,
							name: "exp_test_ab",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 2,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: true,
							audienceMismatch: false,
						},
						{
							id: 2,
							name: "exp_test_abc",
							unit: "session_id",
							exposedAt: 1611141535729,
							variant: 2,
							assigned: true,
							eligible: true,
							overridden: false,
							fullOn: false,
							custom: true,
							audienceMismatch: false,
						},
					],
				},
				sdk,
				context,
				undefined
			);
		});

		it("should throw after finalized() call", async () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			expect(context.pending()).toEqual(1);

			const finalizePromise = context.finalize();

			expect(context.isFinalizing()).toEqual(true);
			expect(() => context.customAssignment("exp_test_ab", 3)).toThrow();

			await finalizePromise;

			expect(() => context.customAssignment("exp_test_ab", 3)).toThrow();
		});
	});

	describe("customFieldKeys()", () => {
		it("should return custom field keys", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);
			const keys = context.customFieldKeys();

			expect(context.isReady()).toEqual(true);
			expect(keys).toEqual([
				"country",
				"json_object",
				"json_array",
				"json_number",
				"json_string",
				"json_boolean",
				"json_null",
				"json_invalid",
				"languages",
				"text_field",
				"string_field",
				"number_field",
				"boolean_field",
				"false_boolean_field",
				"invalid_type_field",
			]);
		});
	});

	describe("customFieldValue()", () => {
		it("should return custom field value", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);
			const value = context.customFieldValue("exp_test_custom_fields", "country");

			expect(context.isReady()).toEqual(true);
			expect(value).toEqual("US,PT,ES");
		});

		it("should return parsed JSON fields", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_abc", "json_object")).toEqual({ 123: 1, 456: 0 });
			expect(context.customFieldValue("exp_test_abc", "json_array")).toEqual(["hello", "world"]);
			expect(context.customFieldValue("exp_test_abc", "json_number")).toEqual(123);
			expect(context.customFieldValue("exp_test_abc", "json_string")).toEqual("hello");
			expect(context.customFieldValue("exp_test_abc", "json_boolean")).toEqual(true);
			expect(context.customFieldValue("exp_test_abc", "json_null")).toEqual(null);
		});

		it("should return string and text fields", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_custom_fields", "text_field")).toEqual("hello text");
			expect(context.customFieldValue("exp_test_custom_fields", "string_field")).toEqual("hello string");
		});

		it("should return parsed number fields", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_custom_fields", "number_field")).toEqual(123);
		});

		it("should return parsed boolean fields", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_custom_fields", "boolean_field")).toEqual(true);
			expect(context.customFieldValue("exp_test_custom_fields", "false_boolean_field")).toEqual(false);
		});

		it("should log an error when JSON cannot be parsed", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_abc", "json_invalid")).toEqual(null);
			expect(defaultEventLogger).toHaveBeenCalledWith(
				context,
				"error",
				expect.objectContaining({
					message: expect.stringContaining("Failed to parse JSON custom field value 'json_invalid' for experiment 'exp_test_abc'")
				})
			);
		});

		it("should log an error when a field type is invalid", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);

			expect(context.customFieldValue("exp_test_custom_fields", "invalid_type_field")).toEqual(null);
			expect(defaultEventLogger).toHaveBeenCalledWith(
				context,
				"error",
				expect.objectContaining({
					message: "Unknown custom field type 'invalid' for experiment 'exp_test_custom_fields' and key 'invalid_type_field' - you may need to upgrade to the latest SDK version"
				})
			);
		});
	});

	describe("customFieldValueType()", () => {
		it("should return custom field value type", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.pending()).toEqual(0);
			const value = context.customFieldValueType("exp_test_custom_fields", "country");

			expect(context.isReady()).toEqual(true);
			expect(value).toEqual("string");
		});
	});

	describe("includeSystemAttributes", () => {
		it("should not include system attributes by default", async () => {
			const defaultOptions = { publishDelay: -1, refreshPeriod: 0 };

			const context = new Context(sdk, defaultOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			expect(request.attributes).toBeUndefined();
		});

		it("should include system attributes when includeSystemAttributes is true", async () => {
			const optionsWithSystemAttrs = {
				publishDelay: -1,
				refreshPeriod: 0,
				includeSystemAttributes: true,
			};

			const context = new Context(sdk, optionsWithSystemAttrs, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			expect(request.attributes).toBeDefined();
			expect(request.attributes.length).toBeGreaterThanOrEqual(4);

			const sdkNameAttr = request.attributes.find((a: any) => a.name === "sdk_name");
			const sdkVersionAttr = request.attributes.find((a: any) => a.name === "sdk_version");
			const applicationAttr = request.attributes.find((a: any) => a.name === "application");
			const environmentAttr = request.attributes.find((a: any) => a.name === "environment");

			expect(sdkNameAttr).toBeDefined();
			expect(sdkNameAttr.value).toEqual("absmartly-javascript-sdk");
			expect(sdkNameAttr.setAt).toEqual(expect.any(Number));

			expect(sdkVersionAttr).toBeDefined();
			expect(sdkVersionAttr.value).toEqual(SDK_VERSION);
			expect(sdkVersionAttr.setAt).toEqual(expect.any(Number));

			expect(applicationAttr).toBeDefined();
			expect(applicationAttr.value).toEqual("website");
			expect(applicationAttr.setAt).toEqual(expect.any(Number));

			expect(environmentAttr).toBeDefined();
			expect(environmentAttr.value).toEqual("production");
			expect(environmentAttr.setAt).toEqual(expect.any(Number));
		});

		it("should prepend system attributes before user attributes", async () => {
			const optionsWithSystemAttrs = {
				publishDelay: -1,
				refreshPeriod: 0,
				includeSystemAttributes: true,
			};

			const context = new Context(sdk, optionsWithSystemAttrs, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.attribute("custom_attr", "custom_value");
			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			expect(request.attributes[0].name).toEqual("sdk_name");
			expect(request.attributes[1].name).toEqual("sdk_version");
			expect(request.attributes[2].name).toEqual("application");
			expect(request.attributes[3].name).toEqual("environment");
			expect(request.attributes[4].name).toEqual("custom_attr");
			expect(request.attributes[4].value).toEqual("custom_value");
		});

		it("should include app_version when application version is set", async () => {
			client.getApplication.mockReturnValueOnce({ name: "website", version: 3 });

			const optionsWithSystemAttrs = {
				publishDelay: -1,
				refreshPeriod: 0,
				includeSystemAttributes: true,
			};

			const context = new Context(sdk, optionsWithSystemAttrs, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			const appVersionAttr = request.attributes.find((a: any) => a.name === "app_version");
			expect(appVersionAttr).toBeDefined();
			expect(appVersionAttr.value).toEqual(3);
		});

		it("should not include app_version when application version is 0", async () => {
			const optionsWithSystemAttrs = {
				publishDelay: -1,
				refreshPeriod: 0,
				includeSystemAttributes: true,
			};

			const context = new Context(sdk, optionsWithSystemAttrs, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			const appVersionAttr = request.attributes.find((a: any) => a.name === "app_version");
			expect(appVersionAttr).toBeUndefined();
		});

		it("should include app_version when application version is a semver string", async () => {
			client.getApplication.mockReturnValueOnce({ name: "website", version: "1.2.3" });

			const optionsWithSystemAttrs = {
				publishDelay: -1,
				refreshPeriod: 0,
				includeSystemAttributes: true,
			};

			const context = new Context(sdk, optionsWithSystemAttrs, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			const appVersionAttr = request.attributes.find((a: any) => a.name === "app_version");
			expect(appVersionAttr).toBeDefined();
			expect(appVersionAttr.value).toEqual("1.2.3");
		});

		it("should only include user attributes when includeSystemAttributes is not set", async () => {
			const defaultOptions = { publishDelay: -1, refreshPeriod: 0 };

			const context = new Context(sdk, defaultOptions, contextParams, getContextResponse as any);
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			context.attribute("custom_attr", "custom_value");
			context.treatment("exp_test_ab");

			await context.publish();
			const call = (publisher.publish as ReturnType<typeof vi.fn>).mock.calls[0];
			const request = call[0];

			expect(request.attributes).toEqual([
				{ name: "custom_attr", value: "custom_value", setAt: expect.any(Number) },
			]);
		});
	});

	describe("publishDelay auto-flush", () => {
		beforeEach(() => {
			vi.useFakeTimers({ shouldAdvanceTime: false });
			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin);
		});

		afterEach(() => {
			vi.useRealTimers();
		});

		it("should auto-flush after publishDelay ms when treatment is called", async () => {
			const options = { publishDelay: 100, refreshPeriod: 0 };
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			const context = new Context(sdk, options, contextParams, getContextResponse as any);
			context.treatment("exp_test_ab");
			expect(publisher.publish).not.toHaveBeenCalled();

			await vi.advanceTimersByTimeAsync(100);
			expect(publisher.publish).toHaveBeenCalledTimes(1);
		});

		it("should auto-flush after publishDelay ms when track is called", async () => {
			const options = { publishDelay: 100, refreshPeriod: 0 };
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			const context = new Context(sdk, options, contextParams, getContextResponse as any);
			context.track("goal1", { amount: 100 });
			expect(publisher.publish).not.toHaveBeenCalled();

			await vi.advanceTimersByTimeAsync(100);
			expect(publisher.publish).toHaveBeenCalledTimes(1);
		});

		it("coalesces automatic flushes queued during a slow failing publish", async () => {
			const requests: string[][] = [];
			const sdk = new SDK({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test",
				eventLogger: defaultEventLogger,
				fetchImpl: async (_, init) => {
					const body: PublishParams = JSON.parse(String(init!.body));
					requests.push(body.goals!.map((goal) => goal.name));
					await new Promise((resolve) => setTimeout(resolve, 500));
					return new Response("outage", { status: 401 });
				},
			});
			const context = sdk.createContextWith(contextParams, {}, { publishDelay: 100, refreshPeriod: 0 });
			for (const name of ["a", "b", "c", "d"]) {
				context.track(name);
				await vi.advanceTimersByTimeAsync(100);
			}
			await vi.advanceTimersByTimeAsync(2500);
			expect(requests).toEqual([["a"], ["a", "b", "c", "d"]]);
			expect(context.pending()).toBe(4);
			context.track("e");
			await vi.advanceTimersByTimeAsync(600);
			expect(requests[2]).toEqual(["a", "b", "c", "d", "e"]);
			expect(context.pending()).toBe(5);
		});

		it.each(["explicit", "automatic"])("keeps a cancelled publish pending until a new %s retry", async (retry) => {
			const controller = new AbortController();
			const requests: string[][] = [];
			let release!: () => void;
			const gate = new Promise<void>((resolve) => { release = resolve; });
			const sdk = new SDK({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test",
				eventLogger: defaultEventLogger,
				fetchImpl: async (_, init) => {
					const body: PublishParams = JSON.parse(String(init!.body));
					requests.push(body.goals!.map((goal) => goal.name));
					if (requests.length === 1) await gate;
					return new Response("{}");
				},
			});
			const context = sdk.createContextWith(contextParams, {}, { publishDelay: 100, refreshPeriod: 0 });
			context.track("one");
			const first = context.publish();
			context.track("two");
			await vi.advanceTimersByTimeAsync(150);
			expect(requests).toEqual([["one"]]);
			context.track("three");
			const next = context.publish({ path: "/context", signal: controller.signal });
			controller.abort();
			if (retry === "automatic") context.track("four");
			release();
			await first;
			await expect(next).rejects.toThrow(AbortError);
			await vi.advanceTimersByTimeAsync(retry === "automatic" ? 99 : 1000);
			expect(requests).toEqual([["one"]]);
			expect(context.pending()).toBe(retry === "automatic" ? 3 : 2);
			if (retry === "automatic") await vi.advanceTimersByTimeAsync(1);
			else await context.publish();
			await vi.advanceTimersByTimeAsync(1000);
			expect(requests).toEqual([["one"], retry === "automatic" ? ["two", "three", "four"] : ["two", "three"]]);
			expect(context.pending()).toBe(0);
		});

		it.each(["before", "during"])("retires the automatic flush due %s finalize when the next send is cancelled", async (timing) => {
			const controller = new AbortController();
			const options = { path: "/context", signal: controller.signal };
			const requests: string[][] = [];
			let release!: () => void;
			const gate = new Promise<void>((resolve) => { release = resolve; });
			const sdk = new SDK({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test",
				eventLogger: defaultEventLogger,
				fetchImpl: async (_, init) => {
					const body: PublishParams = JSON.parse(String(init!.body));
					requests.push(body.goals!.map((goal) => goal.name));
					if (requests.length === 1) {
						await gate;
						controller.abort();
					}
					return new Response("{}");
				},
			});
			const context = sdk.createContextWith(contextParams, {}, { publishDelay: 100, refreshPeriod: 0 });
			const toJSON = vi.fn(() => {
				context.track("second");
				return 1;
			});
			context.track("first", { value: { toJSON } });
			const first = timing === "before" ? context.publish() : context.finalize(options);
			await vi.advanceTimersByTimeAsync(160);
			expect(requests).toEqual([["first"]]);
			const finalizing = timing === "before" ? context.finalize(options) : first;
			release();
			await expect(finalizing).rejects.toThrow(AbortError);
			if (timing === "before") await first;
			await vi.advanceTimersByTimeAsync(1000);
			expect(requests).toEqual([["first"]]);
			expect(context.pending()).toBe(1);
			expect(context.isFinalized()).toBe(false);
			await context.finalize();
			await vi.advanceTimersByTimeAsync(1000);
			expect(requests).toEqual([["first"], ["second"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("resumes automatic publishing on new tracking after a failed finalize", async () => {
			const requests: string[][] = [];
			const sdk = new SDK({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test",
				eventLogger: defaultEventLogger,
				fetchImpl: async (_, init) => {
					const body: PublishParams = JSON.parse(String(init!.body));
					requests.push(body.goals!.map((goal) => goal.name));
					return requests.length === 1 ? new Response("outage", { status: 401 }) : new Response("{}");
				},
			});
			const context = sdk.createContextWith(contextParams, {}, { publishDelay: 100, refreshPeriod: 0 });
			const toJSON = vi.fn(() => 1).mockImplementationOnce(() => {
				context.track("second");
				return 1;
			});
			context.track("first", { value: { toJSON } });
			await expect(context.finalize()).rejects.toThrow("outage");
			await vi.advanceTimersByTimeAsync(100);
			expect(requests).toEqual([["first"]]);
			expect(context.pending()).toBe(2);
			context.track("third");
			await vi.advanceTimersByTimeAsync(100);
			expect(requests).toEqual([["first"], ["first", "second", "third"]]);
			expect(context.pending()).toBe(0);
		});

		it("should not create multiple timers for multiple queued events", async () => {
			const options = { publishDelay: 100, refreshPeriod: 0 };
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			const context = new Context(sdk, options, contextParams, getContextResponse as any);
			context.treatment("exp_test_ab");
			context.treatment("exp_test_abc");
			context.track("goal1");

			await vi.advanceTimersByTimeAsync(100);
			expect(publisher.publish).toHaveBeenCalledTimes(1);
		});

		it("should start auto-flush timer after ready if events queued before ready", async () => {
			const options = { publishDelay: 100, refreshPeriod: 0 };
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());

			let resolveData: (data: any) => void;
			const dataPromise = new Promise<any>((resolve) => { resolveData = resolve; });

			const context = new Context(sdk, options, contextParams, dataPromise);
			expect(context.isReady()).toBe(false);

			// Resolve the promise to make context ready
			resolveData!(getContextResponse);
			await context.ready();
			expect(context.isReady()).toBe(true);

			// Queue events after ready
			context.treatment("exp_test_ab");

			// Timer should fire after publishDelay
			await vi.advanceTimersByTimeAsync(100);
			expect(publisher.publish).toHaveBeenCalledTimes(1);
		});
	});

	describe("refreshPeriod auto-refresh", () => {
		beforeEach(() => {
			vi.useFakeTimers({ shouldAdvanceTime: false });
			vi.spyOn(Date, "now").mockImplementation(() => timeOrigin);
		});

		afterEach(() => {
			vi.useRealTimers();
		});

		it("should start refresh timer when refreshPeriod > 0", async () => {
			const options = { publishDelay: -1, refreshPeriod: 1000 };
			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(getContextResponse));

			const context = new Context(sdk, options, contextParams, getContextResponse as any);
			expect(context.isReady()).toBe(true);

			await vi.advanceTimersByTimeAsync(1000);
			expect(provider.getContextData).toHaveBeenCalledTimes(1);
		});

		it("should call refresh multiple times on interval", async () => {
			const options = { publishDelay: -1, refreshPeriod: 1000 };
			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(getContextResponse));

			const context = new Context(sdk, options, contextParams, getContextResponse as any);

			await vi.advanceTimersByTimeAsync(3000);
			expect(provider.getContextData).toHaveBeenCalledTimes(3);
		});

		it("should stop refresh timer on finalize", async () => {
			const options = { publishDelay: -1, refreshPeriod: 1000 };
			(provider.getContextData as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve(getContextResponse));

			const context = new Context(sdk, options, contextParams, getContextResponse as any);

			await context.finalize();

			await vi.advanceTimersByTimeAsync(3000);
			expect(provider.getContextData).not.toHaveBeenCalled();
		});
	});

	describe("event logger resilience", () => {
		it("should not crash when event logger throws on treatment", () => {
			const throwingLogger = vi.fn().mockImplementation(() => { throw new Error("logger broken"); });
			const context = new Context(sdk, { ...contextOptions, eventLogger: throwingLogger }, contextParams, getContextResponse as any);
			expect(() => context.treatment("exp_test_ab")).not.toThrow();
		});

		it("should not crash when event logger throws on track", () => {
			const throwingLogger = vi.fn().mockImplementation(() => { throw new Error("logger broken"); });
			const context = new Context(sdk, { ...contextOptions, eventLogger: throwingLogger }, contextParams, getContextResponse as any);
			expect(() => context.track("goal1", { amount: 1 })).not.toThrow();
		});

		it("should not crash when event logger throws on publish", async () => {
			const throwingLogger = vi.fn().mockImplementation(() => { throw new Error("logger broken"); });
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(Promise.resolve());
			const context = new Context(sdk, { ...contextOptions, eventLogger: throwingLogger }, contextParams, getContextResponse as any);
			context.treatment("exp_test_ab");
			await expect(context.publish()).resolves.toBeUndefined();
		});
	});

	describe("default publish batches", () => {
		const mib = 1024 * 1024;

		function setup(reply: (names: string[], body: PublishParams) => number, options: SDKOptions = {}) {
			const requests: { names: string[]; bytes: number; keepalive?: boolean }[] = [];
			const transport: [string, string | undefined, string | null][] = [];
			const fetchImpl: typeof fetch = async (url, init) => {
				transport.push([String(url), init!.method, new Headers(init!.headers).get("X-API-Key")]);
				const json = String(init!.body);
				const body: PublishParams = JSON.parse(json);
				const names = [...(body.exposures ?? []), ...(body.goals ?? [])].map((event) => event.name);
				requests.push({ names, bytes: new TextEncoder().encode(json).length, keepalive: init!.keepalive });
				const status = reply(names, body);
				return new Response(status === 200 ? "{}" : "<html>rejected</html>", { status });
			};
			const sdk = new SDK({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test",
				eventLogger: defaultEventLogger, fetchImpl, ...options,
			});
			const context = sdk.createContextWith(contextParams, {}, contextOptions);
			return { context, requests, transport };
		}

		it("drains an outage backlog using the UTF-8 size of the full wire body", async () => {
			let failures = 3;
			const { context, requests, transport } = setup(() => failures-- > 0 ? 401 : 200);
			context.attribute("shared", "界".repeat(200000));
			const value = '😄"'.repeat(500000);
			for (const name of ["a", "b", "c"]) {
				context.track(name, { value });
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			}
			expect(context.pending()).toBe(3);
			context.track("d", { value });
			await context.publish();
			expect(requests.map((r) => r.names)).toEqual([["a"], ["a", "b"], ["a", "b"], ["a", "b"], ["c", "d"]]);
			expect(requests.every((r) => r.bytes <= 9 * mib && r.keepalive === false)).toBe(true);
			expect(transport).toEqual(Array(5).fill(["https://example.test/context", "PUT", "test"]));
			expect(context.pending()).toBe(0);
		});

		it("counts exposures and goals after unit fanout and restores only the failed tail before new goals", async () => {
			const statuses = [200, 401, 200];
			const { context, requests } = setup(() => statuses.shift()!);
			context.treatment("experiment");
			for (let i = 0; i < 4501; i++) context.track(String(i));
			const publishing = context.publish();
			context.track("new");
			await expect(publishing).rejects.toThrow("<html>rejected</html>");
			expect(context.pending()).toBe(3);
			await context.finalize();
			expect(requests.map((r) => r.names)).toEqual([
				["experiment", ...Array.from({ length: 4499 }, (_, i) => String(i))],
				["4499", "4500"], ["4499", "4500", "new"],
			]);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("uses keepalive only through 64 KiB of UTF-8 JSON", async () => {
			const { context, requests } = setup(() => 200);
			context.track("a", { value: "" });
			await context.publish();
			const prefix = "😄漢🌍！é";
			const value = prefix + "x".repeat(65536 - requests[0]!.bytes - new TextEncoder().encode(prefix).length);
			context.track("b", { value });
			await context.publish();
			context.track("c", { value: value + "x" });
			await context.publish();
			expect(requests.slice(1)).toEqual([
				{ names: ["b"], bytes: 65536, keepalive: true },
				{ names: ["c"], bytes: 65537, keepalive: false },
			]);
		});

		it("sends a 10 MiB single event, retains one byte over and delivers later goals", async () => {
			const { context, requests } = setup(() => 200);
			context.track("a", { value: "" });
			await context.publish();
			const size = 10 * mib - requests[0]!.bytes;
			context.track("b", { value: "x".repeat(size) });
			context.track("c", { value: "x".repeat(size + 1) });
			context.track("d");
			await expect(context.publish()).rejects.toThrow("size limit");
			expect(requests.map((r) => r.names)).toEqual([["a"], ["b"], ["d"]]);
			expect(requests[1]!.bytes).toBe(10 * mib);
			expect(context.pending()).toBe(1);
			await expect(context.publish()).rejects.toThrow("size limit");
			expect(requests).toHaveLength(3);
		});

		it.each(["HTTP 413", "byte limit"])("preserves serialized values when splitting on %s", async (trigger) => {
			const seen: number[][] = [];
			const { context, requests } = setup((names, body) => {
				seen.push(body.goals!.map((goal) => Number(goal.properties!.serial)));
				return names.length > 1 ? 413 : 200;
			});
			let calls = 0;
			const serial = { toJSON: () => ++calls };
			const padding = trigger === "byte limit" ? "x".repeat(5 * mib) : "";
			for (const name of ["a", "b"]) context.track(name, { serial, padding });
			await expect(context.publish()).resolves.toBeUndefined();
			expect(calls).toBe(2);
			expect(seen).toEqual(trigger === "byte limit" ? [[1], [2]] : [[1, 2], [1], [2]]);
			expect(requests.every((request) => request.bytes <= 9 * mib)).toBe(true);
			expect(context.pending()).toBe(0);
		});

		it("splits an HTML 413 and only retries the rejected exposure", async () => {
			let reject = true;
			const { context, requests } = setup((names) => reject && names.includes("bad") ? 413 : 200);
			context.treatment("bad");
			context.treatment("good");
			context.track("later");
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(context.pending()).toBe(1);
			reject = false;
			await context.publish();
			expect(requests.map((r) => r.names)).toEqual([
				["bad", "good", "later"], ["bad", "good"], ["bad"], ["good"], ["later"], ["bad"],
			]);
			const logged = defaultEventLogger.mock.calls.filter(([, name]) => name === "publish");
			expect(logged.map(([, , body]) => (body.exposures ?? body.goals)[0].name)).toEqual(["good", "later", "bad"]);
			expect(context.pending()).toBe(0);
		});

		it("tries fresh events before two persistently rejected events on the next flush", async () => {
			let reject = true;
			const { context, requests } = setup((names) => reject && names.some((n) => n.startsWith("bad")) ? 413 : 200);
			context.treatment("bad1");
			for (const name of ["bad2", "c", "d"]) context.track(name);
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(requests.map((r) => r.names)).toEqual([
				["bad1", "bad2", "c", "d"], ["bad1", "bad2"], ["bad1"], ["bad2"],
			]);
			expect(context.pending()).toBe(4);
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(requests[4]!.names).toEqual(["c", "d"]);
			expect(context.pending()).toBe(2);
			reject = false;
			await context.publish();
			expect(requests.at(-1)!.names).toEqual(["bad1", "bad2"]);
			expect(context.pending()).toBe(0);
		});

		it("keeps unattempted rejects deferred when a retry stops before reaching them", async () => {
			const delivered: string[] = [];
			const { context } = setup((names) => {
				if (names.some((name) => name.startsWith("bad"))) return 413;
				delivered.push(...names);
				return 200;
			});
			for (let i = 1; i <= 4; i++) {
				context.track("bad" + i);
				context.track("ok" + i);
			}
			for (let i = 0; i < 2; i++) {
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
				expect(context.pending()).toBe(4);
			}
			context.track("fresh");
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(delivered).toEqual(["ok1", "ok2", "ok3", "ok4", "fresh"]);
			expect(context.pending()).toBe(4);
		});

		it("revisits recovered events even behind permanently rejected ones", async () => {
			let recovering = false;
			const { context, requests } = setup((names) => recovering && names.every((n) => n.startsWith("ok")) ? 200 : 413);
			for (const name of ["bad1", "bad2", "ok1", "ok2"]) context.track(name);
			for (let i = 0; i < 2; i++) await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			recovering = true;
			for (let i = 0; i < 2; i++) await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(requests.some((r) => r.names.join() === "ok1,ok2")).toBe(true);
			expect(context.pending()).toBe(2);
		});

		it("retries a recovered goal as fresh goals keep exhausting the rejection budget", async () => {
			let recovering = false;
			const delivered: string[] = [];
			const { context, requests } = setup((names) => {
				if (!recovering || names.some((name) => name.startsWith("bad"))) return 413;
				delivered.push(...names);
				return 200;
			});
			context.track("bad");
			context.track("recovered");
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			recovering = true;
			for (let i = 0; i < 4; i++) {
				const start = requests.length;
				context.track("fresh" + i);
				context.track("badA" + i);
				context.track("badB" + i);
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
				expect(requests.length - start).toBeLessThanOrEqual(33);
				expect(delivered).toContain("fresh" + i);
			}
			expect(delivered.sort()).toEqual(["fresh0", "fresh1", "fresh2", "fresh3", "recovered"]);
			expect(context.pending()).toBe(9);
		});

		it.each([1, 2])("keeps goals moving when every flush adds %i rejected exposures", async (count) => {
			const delivered: string[] = [];
			const { context, requests } = setup((names, body) => {
				if (body.exposures) return 413;
				delivered.push(...names);
				return 200;
			});
			for (let i = 0; i < 10; i++) {
				const start = requests.length;
				context.track("fresh" + i);
				for (let j = 0; j < count; j++) context.treatment("bad" + i + "_" + j);
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
				expect(requests.length - start).toBeLessThanOrEqual(33);
				expect(delivered.length + context.pending()).toBe((i + 1) * (count + 1));
				const due = i + 2 - count;
				expect(delivered.slice(0, due)).toEqual(Array.from({ length: due }, (_, k) => "fresh" + k));
			}
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(delivered).toHaveLength(10);
			expect(context.pending()).toBe(10 * count);
		});

		it("delivers a waiting goal while new exposures keep forcing singleton batches", async () => {
			const delivered: string[] = [];
			const { context, requests } = setup((names, body) => {
				if (body.exposures && names.length > 1) return 413;
				delivered.push(...names);
				return 200;
			});
			context.track("waiting");
			for (let i = 0; i < 8; i++) {
				const start = requests.length;
				for (let j = 0; j < 50; j++) context.treatment("exp_" + i + "_" + j);
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
				expect(requests.length - start).toBeLessThanOrEqual(33);
				expect(delivered.length + context.pending()).toBe(1 + (i + 1) * 50);
			}
			expect(delivered.filter((name) => name === "waiting")).toEqual(["waiting"]);
			expect(new Set(delivered).size).toBe(delivered.length);
		});

		it("sends valid events around unserializable goals and retains the invalid goal", async () => {
			const { context, requests } = setup(() => 200);
			const invalid: Record<string, unknown> = {};
			invalid.self = invalid;
			context.track("before");
			context.track("invalid", { invalid });
			context.track("after");
			await expect(context.publish()).rejects.toThrow(TypeError);
			expect(requests.flatMap((r) => r.names)).toEqual(["before", "after"]);
			expect(context.pending()).toBe(1);
			delete invalid.self;
			await context.publish();
			expect(requests.at(-1)!.names).toEqual(["invalid"]);
		});

		it.each(["publish", "finalize"] as const)("snapshots a queued %s at invocation", async (method) => {
			const seen: PublishParams[] = [];
			const { context, requests } = setup((_, body) => {
				seen.push(body);
				return 200;
			});
			context.track("first");
			const first = context.publish();
			const cart = { items: [1] };
			const toJSON = vi.fn(() => cart.items.length);
			context.attribute("shared", cart);
			context.track("buy", { cart, count: { toJSON } });
			const next = context[method]();
			cart.items.length = 0;
			expect(requests).toHaveLength(1);
			await Promise.all([first, next]);
			expect(requests.map((request) => request.names)).toEqual([["first"], ["buy"]]);
			expect(seen[1]!.goals![0]!.properties).toEqual({ cart: { items: [1] }, count: 1 });
			expect(seen[1]!.attributes!.find((item) => item.name === "shared")!.value).toEqual({ items: [1] });
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(method === "finalize");
		});

		it("keeps queued calls separate and retries only a failed tail before the next snapshot", async () => {
			const statuses = [200, 401, 200, 200];
			const seen: unknown[] = [];
			const { context, requests } = setup((_, body) => {
				seen.push(body.goals!.at(-1)!.properties);
				return statuses.shift()!;
			});
			for (let i = 0; i < 4501; i++) context.track(String(i));
			const first = context.publish();
			const cart = { items: [1] };
			context.track("second", { cart });
			const second = context.publish();
			cart.items.push(2);
			context.track("third", { cart });
			const third = context.publish();
			cart.items.push(3);
			context.track("later");
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), second, third]);
			expect(requests[0]!.names).toHaveLength(4500);
			expect(requests.slice(1).map((r) => r.names)).toEqual([["4500"], ["4500", "second"], ["third"]]);
			expect(seen.slice(2)).toEqual([{ cart: { items: [1] } }, { cart: { items: [1, 2] } }]);
			expect(context.pending()).toBe(1);
		});

		it("keeps the original wire value when a queued call retries an unconfirmed event", async () => {
			const seen: unknown[] = [];
			const { context } = setup((_, body) => {
				seen.push(body.goals![0]!.properties);
				return seen.length === 1 ? 401 : 200;
			});
			const cart = { items: [1] };
			context.track("first", { cart });
			const first = context.publish();
			context.track("second");
			const next = context.finalize();
			cart.items.length = 0;
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), next]);
			expect(seen).toEqual([{ cart: { items: [1] } }, { cart: { items: [1] } }]);
			expect(context.pending()).toBe(0);
		});

		it.each(["publish", "finalize"] as const)("snapshots attributes for an empty queued %s that retries a goal", async (method) => {
			const seen: PublishParams[] = [];
			const { context } = setup((_, body) => {
				seen.push(body);
				return seen.length === 1 ? 401 : 200;
			});
			const cart = { items: [1, 2] };
			const toJSON = vi.fn(() => cart.items.length);
			context.attribute("cart", cart);
			context.track("buy", { cart, count: { toJSON } });
			const first = context.publish();
			cart.items.push(3);
			const next = context[method]();
			cart.items.length = 0;
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), next]);
			expect(seen.map((body) => body.attributes!.find((item) => item.name === "cart")!.value))
				.toEqual([{ items: [1, 2] }, { items: [1, 2, 3] }]);
			expect(seen.map((body) => body.goals![0]!.properties)).toEqual([
				{ cart: { items: [1, 2] }, count: 2 }, { cart: { items: [1, 2] }, count: 2 },
			]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(method === "finalize");
		});

		it("retries failed exposures ahead of exposures from a queued publish", async () => {
			const statuses = [401, 200];
			const { context, requests } = setup(() => statuses.shift()!);
			context.treatment("first");
			const first = context.publish();
			context.treatment("second");
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), context.publish()]);
			expect(requests.map((request) => request.names)).toEqual([["first"], ["first", "second"]]);
			expect(context.pending()).toBe(0);
		});

		it("lets a metadata serializer queue an empty publish without serializing recursively", async () => {
			const { context, requests } = setup(() => 200);
			let nested: Promise<void> | undefined;
			const toJSON = vi.fn(() => {
				nested = context.publish();
				return 1;
			});
			context.attribute("shared", { toJSON });
			context.track("first");
			await context.publish();
			await nested;
			expect(requests.map((request) => request.names)).toEqual([["first"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
		});

		it("shares the attribute being serialized with a reentrant retry", async () => {
			const seen: PublishParams[] = [];
			const { context } = setup((_, body) => {
				seen.push(body);
				return seen.length === 1 ? 401 : 200;
			});
			let nested: Promise<void> | undefined;
			const cart = { items: [1, 2] };
			const toJSON = vi.fn(() => {
				context.track("second", { cart });
				nested = context.publish();
				return cart;
			});
			context.attribute("shared", { toJSON });
			context.track("first");
			const first = context.publish();
			cart.items.length = 0;
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), nested]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(seen.map((body) => body.goals!.map((goal) => goal.name))).toEqual([["first"], ["first", "second"]]);
			expect(seen[1]!.goals![1]!.properties).toEqual({ cart: { items: [1, 2] } });
			expect(seen[1]!.attributes!.find((item) => item.name === "shared")!.value).toEqual({ items: [1, 2] });
			expect(context.pending()).toBe(0);
		});

		it.each([false, true])("avoids replaying a finalize attribute serializer that tracks a goal and publishes %s", async (publish) => {
			const seen: PublishParams[] = [];
			const { context, requests } = setup((_, body) => {
				seen.push(body);
				return 200;
			});
			const nested: Promise<void>[] = [];
			const toJSON = vi.fn(() => {
				if (context.getAttribute("added")) throw new Error("Repeated serialization");
				context.attribute("added", 3);
				context.unit("device_id", 42);
				context.track("second");
				if (publish) nested.push(context.publish());
				return 2;
			});
			context.attribute("shared", { toJSON });
			context.track("first");
			await context.finalize();
			await Promise.all(nested);
			expect(requests.map((request) => request.names)).toEqual([["first"], ["second"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(seen[1]!.units).toEqual([...publishUnits, { type: "device_id", uid: hashUnit(42) }]);
			expect(seen[1]!.attributes!.slice(-2)).toEqual([
				{ name: "shared", value: 2, setAt: timeOrigin }, { name: "added", value: 3, setAt: timeOrigin },
			]);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("waits for an empty reentrant publish without recapturing attributes on finalize", async () => {
			const { context, requests } = setup(() => 200);
			let nested: Promise<void> | undefined;
			let settled = false;
			const toJSON = vi.fn(() => {
				if (nested) throw new Error("Repeated serialization");
				nested = context.publish().then(() => { settled = true; });
				return undefined;
			});
			context.attribute("shared", { toJSON });
			context.track("first");
			await context.finalize();
			expect(settled).toBe(true);
			expect(requests.map((request) => request.names)).toEqual([["first"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.isFinalized()).toBe(true);
		});

		it("retains both calls when the shared attribute serializer fails after reentry", async () => {
			const { context, requests } = setup(() => 200);
			let nested: Promise<void> | undefined;
			const toJSON = vi.fn(() => {
				if (nested) return 1;
				context.track("second");
				nested = context.publish();
				throw new Error("Cannot encode attribute");
			});
			context.attribute("shared", { toJSON });
			context.track("first");
			const first = context.publish();
			await Promise.all([first, nested].map((call) => expect(call).rejects.toThrow("Cannot encode attribute")));
			expect(requests).toHaveLength(0);
			expect(context.pending()).toBe(2);
			await context.publish();
			expect(requests.map((request) => request.names)).toEqual([["first", "second"]]);
			expect(toJSON).toHaveBeenCalledTimes(2);
			expect(context.pending()).toBe(0);
		});

		it.each(["publish", "finalize"] as const)("preserves each publish's metadata when a %s attribute serializer publishes again", async (method) => {
			const seen: PublishParams[] = [];
			const { context } = setup((_, body) => {
				seen.push(body);
				return 200;
			});
			const cart = { items: [1] };
			let nested: Promise<void> | undefined;
			const toJSON = vi.fn((key: string) => {
				vi.mocked(Date.now).mockReturnValue(timeOrigin + 1);
				cart.items.push(2);
				context.unit("device_id", 42);
				context.attribute("extra", cart);
				context.track("second");
				nested = context.publish();
				cart.items.length = 0;
				return key;
			});
			context.attribute("cart", cart);
			context.attribute("shared", { toJSON });
			context.track("first");
			const first = context[method]();
			expect(seen).toHaveLength(1);
			await Promise.all([first, nested]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(seen.map((body) => body.goals!.map((goal) => goal.name))).toEqual([["first"], ["second"]]);
			expect(seen.map((body) => body.units)).toEqual([publishUnits, [...publishUnits, { type: "device_id", uid: hashUnit(42) }]]);
			expect(seen.map((body) => body.publishedAt)).toEqual([timeOrigin, timeOrigin + 1]);
			expect(seen.map((body) => body.attributes!.filter((item) => ["cart", "shared", "extra"].includes(item.name)))).toEqual([
				[{ name: "cart", value: { items: [1] }, setAt: timeOrigin }, { name: "shared", value: "value", setAt: timeOrigin }],
				[
					{ name: "cart", value: { items: [1, 2] }, setAt: timeOrigin },
					{ name: "shared", value: "value", setAt: timeOrigin },
					{ name: "extra", value: { items: [1, 2] }, setAt: timeOrigin + 1 },
				],
			]);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(method === "finalize");
		});

		it("restores both snapshots when queued metadata cannot be serialized after a failed send", async () => {
			const { context, requests } = setup((names) => names.length === 1 ? 401 : 200);
			context.track("first");
			const first = context.publish();
			const bad: Record<string, unknown> = {};
			bad.self = bad;
			context.attribute("shared", bad);
			context.track("second");
			const second = context.publish();
			delete bad.self;
			await Promise.all([expect(first).rejects.toThrow("<html>rejected</html>"), expect(second).rejects.toThrow(TypeError)]);
			expect(context.pending()).toBe(2);
			await context.publish();
			expect(requests.map((request) => request.names)).toEqual([["first"], ["first", "second"]]);
			expect(context.pending()).toBe(0);
		});

		it("preserves a queued serialization failure while sending surrounding goals", async () => {
			const { context, requests } = setup(() => 200);
			context.track("first");
			const first = context.publish();
			const bad: Record<string, unknown> = {};
			bad.self = bad;
			context.track("bad", { bad });
			context.track("valid");
			const second = context.publish();
			delete bad.self;
			await first;
			await expect(second).rejects.toThrow(TypeError);
			expect(context.pending()).toBe(1);
			await context.publish();
			expect(requests.map((r) => r.names)).toEqual([["first"], ["valid"], ["bad"]]);
		});

		it("skips a locally oversized overdue retry so a recovered goal can progress", async () => {
			let recovery = false;
			const { context, requests } = setup((names) => recovery && names.every((n) => n === "recovered") ? 200 : 413);
			context.track("large", { data: "x".repeat(10 * mib - 1024) });
			context.track("recovered");
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			context.attribute("shared", "x".repeat(1024));
			recovery = true;
			for (let i = 0; i < 2; i++) {
				context.track("badA" + i);
				context.track("badB" + i);
				await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			}
			expect(requests.map((request) => request.names).filter((names) => names.includes("recovered"))).toEqual([
				["recovered"], ["recovered"],
			]);
			expect(context.pending()).toBe(5);
		});

		it("runs a queued finalize after a failing publish", async () => {
			const statuses = [401, 200];
			const { context, requests } = setup(() => statuses.shift()!);
			context.track("first");
			const publishing = context.publish();
			context.track("second");
			const finalizing = context.finalize();
			await Promise.all([expect(publishing).rejects.toThrow("<html>rejected</html>"), finalizing]);
			expect(requests.map((r) => r.names)).toEqual([["first"], ["first", "second"]]);
			expect(context.isFinalized()).toBe(true);
			expect(context.pending()).toBe(0);
		});

		it("increases batch size again after isolating a large pair", async () => {
			const { context, requests } = setup((names) => names.includes("a") && names.includes("b") ? 413 : 200);
			context.track("a");
			context.track("b");
			for (let i = 0; i < 200; i++) context.track(String(i));
			await expect(context.publish()).resolves.toBeUndefined();
			expect(requests.length).toBeLessThan(32);
			expect(context.pending()).toBe(0);
		});

		it("stops after 32 additional requests when the server only accepts singles", async () => {
			const { context, requests } = setup((names) => names.length > 1 ? 413 : 200);
			for (let i = 0; i < 100; i++) context.track(String(i));
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(requests).toHaveLength(33);
			expect(context.pending()).toBe(100 - requests.filter((r) => r.names.length === 1).length);
		});

		it("counts a transient 503 retry separately from the 32 additional logical sends", async () => {
			let calls = 0;
			const { context, requests } = setup((names) => {
				if (++calls === 2) return 503;
				return names.length > 1 ? 413 : 200;
			});
			for (let i = 0; i < 100; i++) context.track(String(i));
			await expect(context.publish()).rejects.toThrow("<html>rejected</html>");
			expect(requests).toHaveLength(34);
			expect(requests[1]!.names).toEqual(requests[2]!.names);
			expect(context.pending()).toBe(87);
		});

		it("serializes the first request before the caller can mutate nested properties", async () => {
			const bodies: PublishParams[] = [];
			const { context } = setup((_, body) => {
				bodies.push(body);
				return 200;
			});
			const cart = { items: [1, 2] };
			context.track("buy", { cart });
			const publishing = context.publish();
			cart.items.length = 0;
			await publishing;
			expect(bodies[0]!.goals![0]!.properties).toEqual({ cart: { items: [1, 2] } });
		});

		it("snapshots nested properties beyond the first batch before returning", async () => {
			const bodies: PublishParams[] = [];
			const { context } = setup((_, body) => {
				bodies.push(body);
				return 200;
			});
			for (let i = 0; i < 4501; i++) context.track(String(i));
			const cart = { items: [1, 2] };
			const toJSON = vi.fn(() => cart.items.length);
			context.track("buy", { cart, count: { toJSON } });
			const publishing = context.publish();
			cart.items.length = 0;
			await publishing;
			expect(bodies.map((body) => body.goals!.length)).toEqual([4500, 2]);
			expect(bodies[1]!.goals![1]!.properties).toEqual({ cart: { items: [1, 2] }, count: 2 });
			expect(toJSON).toHaveBeenCalledTimes(1);
		});

		it("queues a reentrant finalize during serialization until the failed batch is restored", async () => {
			const { context, requests } = setup((names) => names.length === 1 && names[0] === "first" ? 401 : 200);
			let finalizing: Promise<void> | undefined;
			const toJSON = vi.fn(() => {
				if (!finalizing) {
					context.track("second");
					finalizing = context.finalize();
				}
				return 1;
			});
			context.track("first", { value: { toJSON } });
			const publishing = context.publish();
			await expect(publishing).rejects.toThrow("<html>rejected</html>");
			await finalizing;
			expect(requests.map((request) => request.names)).toEqual([["first"], ["first", "second"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("shares a finalize already in progress with synchronous serializers", async () => {
			const { context, requests } = setup(() => 200);
			let nested: Promise<void> | undefined;
			const toJSON = vi.fn(() => {
				nested = context.finalize();
				return 1;
			});
			context.track("first", { value: { toJSON } });
			const finalizing = context.finalize();
			await Promise.all([finalizing, nested]);
			expect(nested).toBe(finalizing);
			expect(requests.map((request) => request.names)).toEqual([["first"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(defaultEventLogger.mock.calls.filter(([, name]) => name === "finalize")).toHaveLength(1);
		});

		it.each([200, 401])("drains goals tracked by a finalize serializer with status %i", async (status) => {
			const seen: unknown[] = [];
			const { context, requests } = setup((names, body) => {
				if (names[0] === "second") return status;
				seen.push(body.goals![0]!.properties!.discount);
				return 200;
			});
			const toJSON = vi.fn(() => {
				const discount = context.peekVariableValue("discount", 3);
				context.track("second");
				return discount;
			});
			context.track("first", { discount: { toJSON } });
			const finalizing = context.finalize();
			expect(() => context.track("late")).toThrow("finalized");
			if (status === 200) await finalizing;
			else await expect(finalizing).rejects.toThrow("<html>rejected</html>");
			expect(seen).toEqual([3]);
			expect(requests.map((request) => request.names)).toEqual([["first"], ["second"]]);
			expect(toJSON).toHaveBeenCalledTimes(1);
			expect(context.pending()).toBe(status === 200 ? 0 : 1);
			expect(context.isFinalized()).toBe(status === 200);
		});

		it.each([200, 401])("allows synchronous reads during every finalize pass and drains through status %i", async (status) => {
			const seen: unknown[] = [];
			const blocked: boolean[] = [];
			const { context, requests } = setup((names, body) => {
				seen.push(body.goals![0]!.properties!.discount);
				blocked.push(context.isFinalizing());
				return names[0] === "third" && seen.length === 3 ? status : 200;
			});
			const third = vi.fn(() => context.peekVariableValue("discount", 3));
			const second = vi.fn(() => {
				const discount = context.peekVariableValue("discount", 2);
				context.track("third", { discount: { toJSON: third } });
				return discount;
			});
			const first = vi.fn(() => {
				context.track("second", { discount: { toJSON: second } });
				return context.peekVariableValue("discount", 1);
			});
			context.track("first", { discount: { toJSON: first } });
			const finalizing = context.finalize();
			expect(() => context.track("late")).toThrow("finalized");
			expect(() => context.peekVariableValue("discount", 0)).toThrow("finalized");
			if (status === 401) {
				await expect(finalizing).rejects.toThrow("<html>rejected</html>");
				expect(context.pending()).toBe(1);
				expect(context.isFinalized()).toBe(false);
				await context.finalize();
			} else await finalizing;
			expect(seen).toEqual(status === 401 ? [1, 2, 3, 3] : [1, 2, 3]);
			expect(blocked.every(Boolean)).toBe(true);
			expect(requests.map((r) => r.names)).toEqual(status === 401
				? [["first"], ["second"], ["third"], ["third"]] : [["first"], ["second"], ["third"]]);
			expect(first).toHaveBeenCalledTimes(1);
			expect(second).toHaveBeenCalledTimes(1);
			expect(third).toHaveBeenCalledTimes(status === 401 ? 2 : 1);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("waits for a publish started by a finalize serializer and leaves failed retries accessible", async () => {
			const statuses = [200, 401, 401, 200];
			const { context, requests } = setup(() => statuses.shift()!);
			let nested: Promise<unknown> | undefined;
			const toJSON = () => {
				context.track("second");
				nested = expect(context.publish()).rejects.toThrow("<html>rejected</html>");
				return 1;
			};
			context.track("first", { value: { toJSON } });
			const finalizing = context.finalize();
			await Promise.all([nested, expect(finalizing).rejects.toThrow("<html>rejected</html>")]);
			expect(context.isFinalized()).toBe(false);
			expect(context.pending()).toBe(1);
			await context.finalize();
			expect(requests.map((r) => r.names)).toEqual([["first"], ["second"], ["second"], ["second"]]);
			expect(context.pending()).toBe(0);
			expect(context.isFinalized()).toBe(true);
		});

		it("forwards the abort signal when finalize flushes a serializer's new goal", async () => {
			const controller = new AbortController();
			const { context, requests } = setup(() => {
				controller.abort();
				return 200;
			});
			const toJSON = () => {
				context.track("second");
				return 1;
			};
			context.track("first", { value: { toJSON } });
			await expect(context.finalize({ path: "/context", signal: controller.signal })).rejects.toThrow(AbortError);
			expect(requests.map((r) => r.names)).toEqual([["first"]]);
			expect(context.pending()).toBe(1);
			expect(context.isFinalized()).toBe(false);
		});

		it("uses an overridden publish on a default client", async () => {
			const publish = vi.fn().mockResolvedValue({});
			const fetchImpl = vi.fn(async () => new Response("{}"));
			const client = new DefaultClient({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test", fetchImpl,
			});
			client.publish = publish;
			const { context } = setup(() => 200, { client });
			context.track("first");
			await context.publish({ path: "/context", timeout: 123 });
			expect(fetchImpl).not.toHaveBeenCalled();
			expect(publish).toHaveBeenCalledTimes(1);
			expect(publish.mock.calls[0]![0].goals.map((goal: { name: string }) => goal.name)).toEqual(["first"]);
			expect(publish.mock.calls[0]![1]).toEqual({ path: "/context", timeout: 123 });
		});

		it.each(["put", "request"])("respects an overridden %s with inherited publish", async (method) => {
			const transport = vi.fn().mockResolvedValue({});
			const CustomClient = method === "put"
				? class extends DefaultClient { override put = transport; }
				: class extends DefaultClient { override request = transport; };
			const fetchImpl = vi.fn(async () => new Response("{}"));
			const client = new CustomClient({
				application: "website", environment: "test", endpoint: "https://example.test", apiKey: "test", fetchImpl,
			});
			const { context } = setup(() => 200, { client });
			for (let i = 0; i < 4501; i++) context.track(String(i));
			await context.publish({ path: "/context", timeout: 123 });
			expect(fetchImpl).not.toHaveBeenCalled();
			expect(transport).toHaveBeenCalledTimes(1);
			expect(transport.mock.calls[0]![0]).toMatchObject({ path: "/context", timeout: 123 });
			expect(transport.mock.calls[0]![0].body.goals).toHaveLength(4501);
			expect(context.pending()).toBe(0);
		});

		it("retains the unsent tail when the caller aborts between requests", async () => {
			const controller = new AbortController();
			const { context, requests } = setup(() => {
				controller.abort();
				return 200;
			});
			for (let i = 0; i < 4501; i++) context.track(String(i));
			await expect(context.publish({ path: "/context", signal: controller.signal })).rejects.toThrow(AbortError);
			expect(requests).toHaveLength(1);
			expect(context.pending()).toBe(1);
			await context.publish();
			expect(requests[1]!.names).toEqual(["4500"]);
		});

		it("retains the whole snapshot when shared attributes alone are too large", async () => {
			const { context, requests } = setup(() => 200);
			context.attribute("data", "x".repeat(10 * mib));
			context.track("a");
			context.track("b");
			await expect(context.publish()).rejects.toThrow("metadata");
			expect(requests).toHaveLength(0);
			expect(context.pending()).toBe(2);
		});

		it.each(["publisher", "client"])("keeps the custom %s contract for large snapshots", async (kind) => {
			const publish = vi.fn().mockResolvedValue({});
			const options = kind === "publisher" ? { publisher: { publish } } : { client: { ...client, getContext: vi.fn(), publish } };
			const { context, requests } = setup(() => 200, options);
			for (let i = 0; i < 4501; i++) context.track(String(i));
			await context.publish();
			expect(requests).toHaveLength(0);
			expect(publish).toHaveBeenCalledTimes(1);
			expect(publish.mock.calls[0]![0].goals).toHaveLength(4501);
		});
	});

	describe("flush data preservation on failure", () => {
		it("should preserve events on publish failure and retry", async () => {
			(publisher.publish as ReturnType<typeof vi.fn>)
				.mockReturnValueOnce(Promise.reject(new Error("network error")))
				.mockReturnValueOnce(Promise.resolve());

			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			context.treatment("exp_test_ab");

			// First publish fails
			await expect(context.publish()).rejects.toThrow("network error");

			// Events should still be pending
			expect(context.pending()).toBe(1);

			// Second publish succeeds with the preserved events
			await context.publish();
			expect(context.pending()).toBe(0);
			expect(publisher.publish).toHaveBeenCalledTimes(2);
		});

		it("should not lose new events queued during in-flight publish", async () => {
			let resolvePublish: () => void;
			(publisher.publish as ReturnType<typeof vi.fn>).mockReturnValue(new Promise<void>((resolve) => { resolvePublish = resolve; }));

			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			context.treatment("exp_test_ab");

			const publishPromise = context.publish();

			// Queue new event while publish is in-flight
			context.track("goal1");
			expect(context.pending()).toBe(1); // new event pending

			// Resolve the first publish
			resolvePublish!();
			await publishPromise;

			// New event should still be pending
			expect(context.pending()).toBe(1);
		});
	});

	describe("override cache invalidation", () => {
		it("should queue new exposure when override value changes", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			context.override("exp_test_ab", 2);
			context.treatment("exp_test_ab");
			expect(context.pending()).toBe(1);

			// Same override value — no new exposure
			context.override("exp_test_ab", 2);
			context.treatment("exp_test_ab");
			expect(context.pending()).toBe(1);

			// Different override value — new exposure
			context.override("exp_test_ab", 3);
			context.treatment("exp_test_ab");
			expect(context.pending()).toBe(2);
		});
	});

	describe("input validation", () => {
		it("treatment() should throw for empty experiment name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.treatment("")).toThrow("Experiment name must be a non-empty string");
		});

		it("peek() should throw for empty experiment name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.peek("")).toThrow("Experiment name must be a non-empty string");
		});

		it("track() should throw for empty goal name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.track("")).toThrow("Goal name must be a non-empty string");
		});

		it("attribute() should throw for empty attribute name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.attribute("", "value")).toThrow("Attribute name must be a non-empty string");
		});

		it("variableValue() should throw for empty key", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.variableValue("", "default")).toThrow("Variable key must be a non-empty string");
		});

		it("override() should throw for empty experiment name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.override("", 1)).toThrow("Experiment name must be a non-empty string");
		});

		it("override() should throw for negative variant", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.override("exp_test_ab", -1)).toThrow("Variant must be a non-negative integer");
		});

		it("override() should throw for non-integer variant", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.override("exp_test_ab", 1.5)).toThrow("Variant must be a non-negative integer");
		});

		it("customAssignment() should throw for empty experiment name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.customAssignment("", 1)).toThrow("Experiment name must be a non-empty string");
		});

		it("customAssignment() should throw for negative variant", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.customAssignment("exp_test_ab", -1)).toThrow("Variant must be a non-negative integer");
		});

		it("customFieldValue() should throw for empty experiment name", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.customFieldValue("", "key")).toThrow("Experiment name must be a non-empty string");
		});

		it("customFieldValue() should throw for empty key", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(() => context.customFieldValue("exp_test_ab", "")).toThrow("Key must be a non-empty string");
		});
	});

	describe("readyError()", () => {
		it("should return null when context succeeds", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.readyError()).toBe(null);
		});

		it("should return the error when context fails", async () => {
			const error = new Error("network failure");
			const context = new Context(sdk, contextOptions, contextParams, Promise.reject(error) as any);
			await context.ready();
			expect(context.readyError()).toBe(error);
		});
	});

	describe("getSDK() and getOptions()", () => {
		it("getSDK() should return the sdk", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			expect(context.getSDK()).toBe(sdk);
		});

		it("getOptions() should return a copy of options", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const options = context.getOptions();
			expect(options.publishDelay).toBe(contextOptions.publishDelay);
			expect(options.refreshPeriod).toBe(contextOptions.refreshPeriod);
			expect(options).not.toBe(contextOptions); // should be a copy
		});
	});

	describe("getUnits() defensive copy", () => {
		it("should return a copy that does not mutate internal state", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			const units = context.getUnits();
			units["hacked"] = "value";
			expect(context.getUnit("hacked")).toBeUndefined();
		});
	});

	describe("peek then treatment", () => {
		it("should queue exposure on treatment after peek", () => {
			const context = new Context(sdk, contextOptions, contextParams, getContextResponse as any);
			context.peek("exp_test_ab");
			expect(context.pending()).toBe(0);
			context.treatment("exp_test_ab");
			expect(context.pending()).toBe(1);
		});
	});
});
