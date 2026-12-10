# 代码能力图 · 明细件（机器产出 · 只读）

> `team/dsh/code-map-20261015.md` 的明细件（主件上限 40 KB 放不下时才会产生）。只放符号名／行号／头注一句话，不含源码正文。

**生成器**：`team/tools/code-map.mjs`；**复跑**：`node team/tools/code-map.mjs`（主件与明细件同一次运行产出）；**幂等验证**：`node team/tools/code-map.mjs --verify`。
**规模**：134 个模块 · 检查件 112 件。

## 1 · 导出与顶层函数明细（全量）

（全量；`name()` ＝ 函数；函数括号内 ＝ **行数**（花括号配对口径），`@L` ＝ 声明行号。）

- `app/src/adapters/approved-values.ts`
  - 导出（6）：EXPECTED_APPROVED_COUNT, EXPECTED_TIER_COUNTS, readApprovedValues(), validateProvenance(), countByTier(), approvedValueById()
  - 顶层函数（7）：describe(3)@L24, isRecord(3)@L28, needString(7)@L32, readApprovedValues(79)@L41, validateProvenance(16)@L122, countByTier(6)@L140, approvedValueById(3)@L148
- `app/src/adapters/compile-inputs.ts`
  - 导出（3）：readParametersFile(), readArchiveJsonFile(), readExtractionFile()
  - 顶层函数（15）：describe(3)@L27, readJsonFile(13)@L31, isRecord(3)@L45, needRecord(6)@L49, needString(7)@L56, optionalString(4)@L64, stringOrNull(4)@L69, readParametersFile(42)@L83, readArchiveJsonFile(15)@L129, readSource(10)@L147, readSupportEntry(23)@L162, readNoEvidenceEntry(17)@L187, readConflictEntry(27)@L206, readPairEntry(16)@L235, readExtractionFile(31)@L253
- `app/src/adapters/file-inputs.ts`
  - 导出（2）：readArchiveFile(), readStateFile()
  - 顶层函数（10）：isRecord(3)@L21, readJsonFile(14)@L25, describe(3)@L40, parseNumberRecord(13)@L45, parseScalar(6)@L60, parseInterval(14)@L68, parseSelector(9)@L90, parseExpression(21)@L107, readArchiveFile(7)@L130, readStateFile(11)@L143
- `app/src/adapters/fixed-clock.ts`
  - 导出（2）：timestampFromEpochSeconds(), createFixedClock()
  - 顶层函数（2）：timestampFromEpochSeconds(3)@L18, createFixedClock(4)@L23
- `app/src/adapters/http-post.ts`
  - 导出（3）：parseHttpUrl(), createHostHttpPost(), createHostHttpGet()
  - 顶层函数（3）：parseHttpUrl(10)@L17, createHostHttpPost(23)@L29, createHostHttpGet(22)@L57
- `app/src/adapters/local-service.ts`
  - 导出（9）：UNAUTH_ROUTES, PRIVATE_PREFIXES, isPrivateAddress(), isAllowedListenHost(), ServiceRoute, ServiceRequest, LocalServiceConfig, LocalService, startLocalService()
  - 顶层函数（4）：isPrivateAddress(3)@L50, isAllowedListenHost(5)@L55, parseTarget(14)@L98, startLocalService(80)@L144
- `app/src/adapters/model-local-endpoint.ts`
  - 导出（2）：LocalEndpointConfig, createLocalEndpointModel()
  - 顶层函数（3）：createLocalEndpointModel(38)@L40, extractText(10)@L80, extractUsage(9)@L92
- `app/src/adapters/model-local-recorded.ts`
  - 导出（2）：LocalRecordedConfig, createLocalRecordedModel()
  - 顶层函数（1）：createLocalRecordedModel(42)@L31
- `app/src/adapters/model-remote.ts`
  - 导出（3）：HttpPost, RemoteModelConfig, createRemoteModel()
  - 顶层函数（3）：createRemoteModel(46)@L46, extractText(16)@L94, extractUsage(9)@L112
- `app/src/adapters/node-builtins.d.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/adapters/record-file.ts`
  - 导出（1）：writeRecordFile()
  - 顶层函数（1）：writeRecordFile(3)@L13
- `app/src/adapters/stub-model.ts`
  - 导出（2）：StubModel, createStubModel()
  - 顶层函数（1）：createStubModel(15)@L28
- `app/src/adapters/ui-api-all.ts`
  - 导出（3）：AllRoutesConfig, buildAllRoutes(), ROUTE_GROUPS
  - 顶层函数（1）：buildAllRoutes(17)@L35
- `app/src/adapters/ui-api-mobile.ts`
  - 导出（9）：MobilePageConfig, buildMobileRoutes(), MOBILE_PAGE_MARKER, SAMPLE_NOTICE, SAMPLE_BLOCK_NAMES, worldSectionHtml(), initStepHeading(), SAMPLE_ARCHIVES, mobilePageHtml()
  - 顶层函数（19）：buildMobileRoutes(11)@L52, worldSectionHtml(2)@L80, initStepHeading(4)@L103, mobilePageHtml(10)@L149, pickSample(9)@L243, writeArchive(8)@L253, worldSelection(7)@L263, worldRefusal(13)@L271, log(4)@L289, setStat(1)@L293, showError(1)@L294, clearOut(1)@L295, render(29)@L298, api(17)@L328, pair(14)@L348, step(8)@L363, read(8)@L372, talk(6)@L381, demoBlocks(3)@L388
- `app/src/adapters/ui-api-pair.ts`
  - 导出（3）：PAIR_QR_FIELDS, PairRouteConfig, buildPairRoutes()
  - 顶层函数（1）：buildPairRoutes(16)@L38
- `app/src/adapters/ui-api-self.ts`
  - 导出（2）：SelfViewConfig, buildSelfRoutes()
  - 顶层函数（1）：buildSelfRoutes(69)@L40
- `app/src/adapters/ui-api-world-types.ts`
  - 导出（3）：InitSession, WorldReadSource, WorldRead
  - 顶层函数（0）：（无）
- `app/src/adapters/ui-api-world.ts`
  - 导出（3）：resolveWorldRead(), buildWorldRoute(), persistWorldAtConfirm()
  - 顶层函数（3）：resolveWorldRead(12)@L23, buildWorldRoute(20)@L40, persistWorldAtConfirm(4)@L66
- `app/src/adapters/ui-api.ts`
  - 导出（14）：READ_ACTIONS, WRITE_ACTIONS, LANDS_ON, UiApiConfig, UiWriteApiConfig, buildUiRoutes(), buildWriteRoutes(), InitSession, WorldRead, buildSelfRoutes, SelfViewConfig, PAIR_QR_FIELDS, buildPairRoutes, PairRouteConfig
  - 顶层函数（8）：buildUiRoutes(70)@L153, radarFigure(4)@L225, buildWriteRoutes(44)@L231, readWorldFromBody(16)@L284, confirmHandler(17)@L302, turnHandler(8)@L321, groupOf(8)@L331, labelOf(8)@L340
- `app/src/adapters/world-persist.ts`
  - 导出（3）：PersistedWorldWrite, worldValueSpan(), persistWorldToStateFile()
  - 顶层函数（7）：describe(3)@L51, isRecord(3)@L58, scanValueEnd(21)@L63, spliceExistingWorld(5)@L86, worldValueSpan(7)@L93, insertWorldKey(10)@L107, persistWorldToStateFile(33)@L124
- `app/src/adapters/world-refusal-code.ts`
  - 导出（4）：WORLD_REFUSAL_CODES, worldRefusalCode(), worldRefusalError(), refusalCodeOf()
  - 顶层函数（3）：worldRefusalCode(3)@L27, worldRefusalError(5)@L32, refusalCodeOf(4)@L43
- `app/src/adapters/world-store.ts`
  - 导出（3）：WORLD_STATE_KEY, PersistedWorldRead, readPersistedWorld()
  - 顶层函数（3）：isRecord(3)@L38, describe(3)@L42, readPersistedWorld(23)@L51
- `app/src/cli/compile.ts`
  - 导出（0）：（无）
  - 顶层函数（4）：describe(3)@L47, parseOptions(18)@L51, needPath(7)@L70, main(67)@L78
- `app/src/cli/connect.ts`
  - 导出（0）：（无）
  - 顶层函数（2）：required(8)@L42, initial_state_expression(6)@L139
- `app/src/cli/export-prompt.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：required(8)@L36
- `app/src/cli/extract-real.ts`
  - 导出（0）：（无）
  - 顶层函数（3）：required(6)@L47, extractJsonObject(8)@L76, parameterIds(6)@L86
- `app/src/cli/main.ts`
  - 导出（0）：（无）
  - 顶层函数（6）：describe(3)@L68, parseRaw(18)@L73, needString(7)@L92, needEpochSeconds(8)@L100, parseOptions(29)@L109, main(87)@L139
- `app/src/cli/mobile-client-smoke.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/probe-local.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：required(8)@L38
- `app/src/cli/stage100.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/stage102.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/stage107.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：required(6)@L37
- `app/src/cli/stage133.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/stage35.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/stage5.ts`
  - 导出（0）：（无）
  - 顶层函数（2）：isRecord(3)@L43, main(195)@L47
- `app/src/cli/stage8.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：required(8)@L35
- `app/src/cli/stage9-repeat.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：coreTreeHash(18)@L42
- `app/src/cli/stage9.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：coreTreeHash(18)@L35
- `app/src/cli/stage95.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/stage97.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/cli/turn-local.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：llamaCount(13)@L48
- `app/src/cli/ui-shell.ts`
  - 导出（0）：（无）
  - 顶层函数（1）：safeJson(7)@L393
- `app/src/cli/world.ts`
  - 导出（0）：（无）
  - 顶层函数（7）：describe(3)@L44, parseOptions(16)@L48, needPath(5)@L65, isRecord(3)@L71, readJson(7)@L75, readWeights(12)@L83, main(59)@L96
- `app/src/clients/mobile/client.ts`
  - 导出（8）：MobileTransport, MOBILE_CLIENT_WRITES, MOBILE_CLIENT_READS, CallResult, MobileClient, MobileClientConfig, isLocalOrPrivateBaseUrl(), createMobileClient()
  - 顶层函数（2）：isLocalOrPrivateBaseUrl(10)@L75, createMobileClient(51)@L95
- `app/src/clients/mobile/token-store.ts`
  - 导出（4）：StoredToken, TokenStore, createMemoryTokenStore(), createFileTokenStore()
  - 顶层函数（2）：createMemoryTokenStore(19)@L38, createFileTokenStore(35)@L59
- `app/src/clients/mobile/transport-fetch.ts`
  - 导出（3）：FetchLike, FetchTransportOptions, createFetchTransport()
  - 顶层函数（2）：hostFetch(5)@L32, createFetchTransport(18)@L39
- `app/src/core/authority/ascension.ts`
  - 导出（2）：ascend(), tombstoneHash()
  - 顶层函数（2）：ascend(17)@L20, tombstoneHash(3)@L39
- `app/src/core/authority/index.ts`
  - 导出（9）：GATE_TIER_REQUIREMENT, TIER_RANK, attemptDirectArchiveWrite, requireTier, verifyMark, withGate, GateWriteResult, ascend, tombstoneHash
  - 顶层函数（0）：（无）
- `app/src/core/authority/permissions.ts`
  - 导出（7）：TIER_RANK, GATE_TIER_REQUIREMENT, verifyMark(), requireTier(), GateWriteResult, withGate(), attemptDirectArchiveWrite()
  - 顶层函数（4）：verifyMark(9)@L32, requireTier(6)@L43, withGate(2)@L73, attemptDirectArchiveWrite(11)@L99
- `app/src/core/compile/attachment.ts`
  - 导出（18）：ATTACHMENT_TYPE_NAMES, ATTACHMENT_TYPE_SOURCE, AttachmentTypeName, ATTACHMENT_COORDINATE_IDS, ATTACHMENT_COORDINATE_SOURCE, AttachmentCoordinateId, ATTACHMENT_COORDINATE_RANGE_TEXT, ATTACHMENT_COORDINATE_RANGE_SOURCE, ATTACHMENT_COORDINATE_PROPERTY, AttachmentUnfilledValue, AttachmentDefaultRow, AttachmentCoordinateRow, AttachmentGap, ATTACHMENT_VALUE_REASON, ATTACHMENT_GAPS, attachmentDefaultTable(), attachmentCoordinateRows(), ATTACHMENT_NOT_DONE
  - 顶层函数（2）：attachmentDefaultTable(7)@L130, attachmentCoordinateRows(9)@L139
- `app/src/core/compile/chain.ts`
  - 导出（31）：REQUIRED_BLOCKS, OPTIONAL_BLOCKS, FREE_TEXT_BLOCKS, STRUCTURED_BLOCKS, TEXT_BLOCK_ORDER, VALUE_UNDETERMINED_REASON, WORLD_VALUE_REASON, WORLD_RULE_SOURCE, blockText(), paragraphsOf(), sourceLocation(), NormalizedEntry, normalizeEvidence(), FREE_TEXT_NUMERIC_PROXY_LEGACY, PARAM_VALUE_RULE, PARAM_VALUE_PATTERN, T5_RULE, INJECTION_UNIT_NOTE, T5_COUNTERFACTUAL_SCOPE, T5Hit, injectionItems(), checkT5(), BLOCK_TERMS, blockTerm(), validateArchive(), validateSupport(), computeCoverage(), CompileInputs, compileChain(), degenerationMetrics(), buildUndeterminedList()
  - 顶层函数（23）：blockText(7)@L78, paragraphsOf(3)@L87, sourceLocation(12)@L92, normalizeEvidence(30)@L116, originalId(11)@L148, entryParameter(3)@L161, injectionItems(16)@L223, observableSnapshot(11)@L241, checkT5(2)@L257, blockTerm(3)@L314, validateArchive(26)@L319, validateSupport(17)@L347, emptyCoverage(3)@L372, computeCoverage(26)@L377, compileChain(250)@L414, supportDirection(8)@L667, renderParameter(11)@L676, renderEvidence(3)@L688, renderTextBlock(14)@L692, degenerationMetrics(70)@L708, t4Status(5)@L779, t4Detail(5)@L785, buildUndeterminedList(12)@L792
- `app/src/core/compile/compare.ts`
  - 导出（7）：fingerprintItems(), dispositionFor(), renderValue(), sameValue(), compareCompilations(), renderComparison(), UNATTRIBUTED
  - 顶层函数（6）：fingerprintItems(3)@L19, dispositionFor(6)@L29, renderValue(3)@L37, sameValue(7)@L42, compareCompilations(59)@L54, renderComparison(16)@L115
- `app/src/core/compile/fingerprint.ts`
  - 导出（4）：fnv1a64(), canonicalNumber(), canonicalize(), fingerprintOf()
  - 顶层函数（4）：fnv1a64(15)@L21, canonicalNumber(7)@L38, canonicalize(26)@L50, fingerprintOf(3)@L78
- `app/src/core/compile/index.ts`
  - 导出（112）：canonicalize, canonicalNumber, fingerprintOf, fnv1a64, compareCompilations, dispositionFor, fingerprintItems, renderComparison, renderValue, sameValue, UNATTRIBUTED, STABILITY_RULE_NOTE, adjudicateStability, collectParameters, hasAbstain, hasConflict, PROTOTYPE_LIBRARY_GAP, PrototypeGapId, PrototypeGapMarker, ATTACHMENT_COORDINATE_IDS, ATTACHMENT_COORDINATE_PROPERTY, ATTACHMENT_COORDINATE_RANGE_SOURCE, ATTACHMENT_COORDINATE_RANGE_TEXT, ATTACHMENT_COORDINATE_SOURCE, ATTACHMENT_GAPS, ATTACHMENT_NOT_DONE, ATTACHMENT_TYPE_NAMES, ATTACHMENT_TYPE_SOURCE, ATTACHMENT_VALUE_REASON, attachmentCoordinateRows, attachmentDefaultTable, AttachmentCoordinateId, AttachmentCoordinateRow, AttachmentDefaultRow, AttachmentGap, AttachmentTypeName, AttachmentUnfilledValue, PARAM_RANGE_BANDS, PARAM_RANGE_BASIS_KINDS, PARAM_RANGE_ENUMS, PARAM_RANGE_GAPS, PARAM_RANGE_NOT_DONE, PARAM_RANGE_TOTAL, ParamRangeBand, ParamRangeBasisKind, ParamRangeEnum, ParamRangeGap, INIT_STEP_LABELS, WORLD_COMBO_COUNT, WORLD_CIV_TYPES, WORLD_DESCRIPTION_NOTE, WORLD_GROUP, WORLD_NATURE_TYPES, WORLD_PARAM_ID_CIV, WORLD_PARAM_ID_NATURE, WORLD_PARAM_IDS, WORLD_REQUIRED_BY_OWNER, WORLD_REQUIRED_MARKER, WORLD_SECTION_MARKER, initStepMarker, isWorldParamId, validateWorld, worldCombos, worldDimensionLabel, worldTypesOf, WorldDimension, WorldSelection, WorldValidation, DERIVED_FROM_ARCHIVE_COUNT, EXTRACTOR_STABILITY_GAP, FRAMEWORK_CONSTANTS, FRAMEWORK_CONSTANT_COUNT, INITIAL_PARAM_COUNT, NUMBERED_PARAM_COUNT, RULE_PARAM_IDS, PRODUCTION_COUNT, TEXT_BLOCK_COUNT, TEXT_BLOCK_TO_STATE, UNIMPLEMENTED_THIS_ROUND, countsAreConsistent, UnimplementedEntry, FREE_TEXT_BLOCKS, FREE_TEXT_NUMERIC_PROXY_LEGACY, INJECTION_UNIT_NOTE, PARAM_VALUE_PATTERN, PARAM_VALUE_RULE, T5_COUNTERFACTUAL_SCOPE, T5_RULE, OPTIONAL_BLOCKS, REQUIRED_BLOCKS, STRUCTURED_BLOCKS, TEXT_BLOCK_ORDER, VALUE_UNDETERMINED_REASON, WORLD_RULE_SOURCE, WORLD_VALUE_REASON, BLOCK_TERMS, blockTerm, blockText, buildUndeterminedList, checkT5, compileChain, computeCoverage, degenerationMetrics, injectionItems, normalizeEvidence, paragraphsOf, sourceLocation, validateArchive, validateSupport, CompileInputs, NormalizedEntry, T5Hit
  - 顶层函数（0）：（无）
- `app/src/core/compile/param-ranges.ts`
  - 导出（10）：PARAM_RANGE_BASIS_KINDS, ParamRangeBasisKind, ParamRangeBand, ParamRangeGap, PARAM_RANGE_BANDS, PARAM_RANGE_GAPS, ParamRangeEnum, PARAM_RANGE_ENUMS, PARAM_RANGE_TOTAL, PARAM_RANGE_NOT_DONE
  - 顶层函数（0）：（无）
- `app/src/core/compile/prototypes.ts`
  - 导出（3）：PrototypeGapId, PrototypeGapMarker, PROTOTYPE_LIBRARY_GAP
  - 顶层函数（0）：（无）
- `app/src/core/compile/scope.ts`
  - 导出（13）：PRODUCTION_COUNT, DERIVED_FROM_ARCHIVE_COUNT, FRAMEWORK_CONSTANT_COUNT, TEXT_BLOCK_COUNT, INITIAL_PARAM_COUNT, NUMBERED_PARAM_COUNT, RULE_PARAM_IDS, TEXT_BLOCK_TO_STATE, FRAMEWORK_CONSTANTS, EXTRACTOR_STABILITY_GAP, countsAreConsistent(), UnimplementedEntry, UNIMPLEMENTED_THIS_ROUND
  - 顶层函数（1）：countsAreConsistent(3)@L73
- `app/src/core/compile/stability.ts`
  - 导出（5）：STABILITY_RULE_NOTE, collectParameters(), adjudicateStability(), hasConflict(), hasAbstain()
  - 顶层函数（5）：observe(7)@L26, collectParameters(11)@L35, adjudicateStability(21)@L52, hasConflict(3)@L75, hasAbstain(3)@L80
- `app/src/core/compile/world.ts`
  - 导出（21）：WORLD_NATURE_TYPES, WORLD_CIV_TYPES, WORLD_PARAM_ID_NATURE, WORLD_PARAM_ID_CIV, WORLD_PARAM_IDS, WORLD_GROUP, WORLD_COMBO_COUNT, WORLD_REQUIRED_BY_OWNER, WORLD_DESCRIPTION_NOTE, WorldDimension, WorldSelection, WorldValidation, isWorldParamId(), worldTypesOf(), worldDimensionLabel(), validateWorld(), worldCombos(), WORLD_SECTION_MARKER, WORLD_REQUIRED_MARKER, INIT_STEP_LABELS, initStepMarker()
  - 顶层函数（6）：isWorldParamId(3)@L73, worldTypesOf(3)@L78, worldDimensionLabel(3)@L83, validateWorld(20)@L92, worldCombos(7)@L114, initStepMarker(3)@L130
- `app/src/core/connect/flow.ts`
  - 导出（9）：CONNECT_PENDING, ProducedParameterRef, composeStateFromProduction(), stateProfile(), injectionSection(), sectionContinuity(), diffProfiles(), diffSections(), fnv1a64Hex()
  - 顶层函数（7）：composeStateFromProduction(10)@L40, stateProfile(6)@L52, injectionSection(3)@L60, sectionContinuity(2)@L65, diffProfiles(14)@L82, diffSections(14)@L98, fnv1a64Hex(10)@L114
- `app/src/core/connect/index.ts`
  - 导出（9）：CONNECT_PENDING, composeStateFromProduction, diffProfiles, diffSections, fnv1a64Hex, injectionSection, sectionContinuity, stateProfile, ProducedParameterRef
  - 顶层函数（0）：（无）
- `app/src/core/connect/offset.ts`
  - 导出（7）：EvidenceDirection, OffsetInputs, RangeAuthority, kFor(), clampToRange(), offsetOf(), Q004_RULE_SOURCE
  - 顶层函数（3）：kFor(6)@L38, clampToRange(5)@L46, offsetOf(5)@L56
- `app/src/core/diary/index.ts`
  - 导出（9）：GAP_TRACE, TIMEZONE_SPLIT_STUB, backfill, dayKey, daysBetween, diarySummary, inferGaps, trigger24h, writePresentDay
  - 顶层函数（0）：（无）
- `app/src/core/diary/library.ts`
  - 导出（9）：TIMEZONE_SPLIT_STUB, GAP_TRACE, dayKey(), daysBetween(), writePresentDay(), trigger24h(), inferGaps(), backfill(), diarySummary()
  - 顶层函数（7）：dayKey(7)@L26, daysBetween(4)@L35, writePresentDay(14)@L41, trigger24h(3)@L60, inferGaps(18)@L82, backfill(16)@L102, diarySummary(12)@L120
- `app/src/core/expression.ts`
  - 导出（6）：DimensionKind, DimensionSpec, EXPRESSION_DIMENSIONS, EXPRESSION_DIMENSION_COUNT, EXPRESSION_BLOCK_LABEL, renderExpression()
  - 顶层函数（1）：renderExpression(6)@L69
- `app/src/core/fuse.ts`
  - 导出（2）：guardedComplete(), withFuseB()
  - 顶层函数（2）：guardedComplete(2)@L19, withFuseB(12)@L49
- `app/src/core/id-authority.ts`
  - 导出（4）：AuthoritativeId, AUTHORITATIVE_IDS, SELF_INVENTED_IDS, SELF_INVENTED_LABEL
  - 顶层函数（0）：（无）
- `app/src/core/index.ts`
  - 导出（31）：(export *), DeltaT, everyAtLeast, everyExactly, elapsedBetweenMarks, IntervalRule, elapsedBetweenRecords, StateRecord, StateUpdate, UpdateForm, UpdateInput, Phase, assembleInjection, runTurn, TurnDeps, TurnInput, TurnResult, EXPRESSION_DIMENSIONS, EXPRESSION_DIMENSION_COUNT, EXPRESSION_BLOCK_LABEL, renderExpression, DimensionKind, DimensionSpec, D_INTERNAL_ORDER, PHASE_ORDER, PHASE_SPECS, runPhases, validatePhaseDependencies, validatePhaseOrder, guardedComplete, withFuseB
  - 顶层函数（0）：（无）
- `app/src/core/injection.ts`
  - 导出（1）：assembleInjection()
  - 顶层函数（1）：assembleInjection(19)@L22
- `app/src/core/memory/activation.ts`
  - 导出（2）：activationAt(), activationAfterUse()
  - 顶层函数（2）：activationAt(13)@L13, activationAfterUse(3)@L28
- `app/src/core/memory/index.ts`
  - 导出（8）：activationAfterUse, activationAt, THRESHOLD_KIND, activationOf, markUsed, memoryCount, retrieve, writeMemory
  - 顶层函数（0）：（无）
- `app/src/core/memory/library.ts`
  - 导出（6）：THRESHOLD_KIND, writeMemory(), memoryCount(), retrieve(), markUsed(), activationOf()
  - 顶层函数（5）：writeMemory(3)@L16, memoryCount(3)@L33, retrieve(17)@L41, markUsed(17)@L60, activationOf(12)@L79
- `app/src/core/model/index.ts`
  - 导出（9）：percentile, runWiring, UsageReporter, LOCAL_SOURCE_STATUS, LOCAL_THRESHOLDS, REMOTE_SOURCE_STATUS, REMOTE_THRESHOLDS, WIRING_LIMITATIONS, WIRING_PENDING_ITEMS
  - 顶层函数（0）：（无）
- `app/src/core/model/sources.ts`
  - 导出（6）：LOCAL_SOURCE_STATUS, REMOTE_SOURCE_STATUS, LOCAL_THRESHOLDS, REMOTE_THRESHOLDS, WIRING_PENDING_ITEMS, WIRING_LIMITATIONS
  - 顶层函数（0）：（无）
- `app/src/core/model/wiring.ts`
  - 导出（3）：UsageReporter, percentile(), runWiring()
  - 顶层函数（2）：percentile(8)@L28, runWiring(2)@L41
- `app/src/core/numeric/approved-config.ts`
  - 导出（3）：EMOTION_DIMENSIONS, Stage3ApprovedConfig, buildApprovedConfig()
  - 顶层函数（5）：numberValue(3)@L58, recordValue(13)@L62, collectDecayRates(13)@L77, collectStageBoundaries(17)@L92, buildApprovedConfig(76)@L114
- `app/src/core/numeric/bias.ts`
  - 导出（5）：WeightEntry, BIAS_DIMENSION_COUNT, BiasInputs, biasForDimension(), appraiseWithBias()
  - 顶层函数（3）：checkShape(14)@L40, biasForDimension(29)@L56, appraiseWithBias(12)@L87
- `app/src/core/numeric/compose.ts`
  - 导出（4）：attachmentSecurity(), ComposeInputs, composeDimension(), composeThenDerive()
  - 顶层函数（4）：attachmentSecurity(3)@L16, resolveBounds(10)@L31, composeDimension(9)@L43, composeThenDerive(10)@L57
- `app/src/core/numeric/decay.ts`
  - 导出（12）：DecayInputs, stepFactor(), decayIterate(), decayClosedForm(), decayCurve(), decayCurveClosedForm(), decayIntegerIterate(), decayIntegerClosedForm(), RationalPair, decayRationalIterate(), decayRationalClosedForm(), decayDimensions()
  - 顶层函数（10）：stepFactor(3)@L32, decayIterate(10)@L40, decayClosedForm(9)@L55, decayCurve(7)@L66, decayCurveClosedForm(7)@L75, decayIntegerIterate(9)@L87, decayIntegerClosedForm(7)@L98, decayRationalIterate(11)@L113, decayRationalClosedForm(10)@L126, decayDimensions(12)@L141
- `app/src/core/numeric/distance.ts`
  - 导出（5）：Standardizer, fitStandardizer(), transform(), euclidean(), sameTransformDistance()
  - 顶层函数（5）：dimensionCount(3)@L20, fitStandardizer(16)@L28, transform(3)@L46, euclidean(8)@L51, sameTransformDistance(16)@L64
- `app/src/core/numeric/dynamics.ts`
  - 导出（8）：IMPACT_MAX_STEPS, softConstraint(), inertiaPush(), affectionContinuousStep(), capImpactSteps(), capImpactMagnitude(), thresholdUnderAnxiety(), isImpact()
  - 顶层函数（7）：softConstraint(3)@L35, inertiaPush(14)@L44, affectionContinuousStep(8)@L63, capImpactSteps(6)@L87, capImpactMagnitude(9)@L95, thresholdUnderAnxiety(16)@L109, isImpact(3)@L127
- `app/src/core/numeric/eight-steps.ts`
  - 导出（7）：StepSide, StepSpec, EIGHT_STEPS, StepImplementation, StepTrace, EightStepResult, runEightSteps()
  - 顶层函数（1）：runEightSteps(29)@L186
- `app/src/core/numeric/index.ts`
  - 导出（91）：UNDETERMINED_INPUTS, UNDETERMINED_INPUT_IDS, UNDETERMINED_CONFIRMATION_NOTE, SUSPENDED_WITH_TRIGGERS, UNIMPLEMENTED_STAGE3, isUndetermined, requireNumber, resolved, undetermined, undeterminedBecause, undeterminedWithReason, undeterminedSpec, decayClosedForm, decayCurve, decayCurveClosedForm, decayDimensions, decayIntegerClosedForm, decayIntegerIterate, decayIterate, decayRationalClosedForm, decayRationalIterate, stepFactor, DecayInputs, RationalPair, regressionClosedForm, regressionCurve, regressionCurveClosedForm, regressionIntegerClosedForm, regressionIntegerIterate, regressionIterate, regressionRationalClosedForm, regressionRationalIterate, RegressionInputs, RegressionRationalPair, attachmentSecurity, composeDimension, composeThenDerive, ComposeInputs, BIAS_DIMENSION_COUNT, appraiseWithBias, biasForDimension, BiasInputs, WeightEntry, AROUSAL_LOAD_ORDER, FIFTH_PAIR, NEGATIVE_DIMENSIONS, NEUTRAL_DIMENSIONS, POSITIVE_DIMENSIONS, arousal, composeVad, mass, VadResult, IMPACT_MAX_STEPS, affectionContinuousStep, capImpactMagnitude, capImpactSteps, inertiaPush, isImpact, softConstraint, thresholdUnderAnxiety, ASYMMETRY_ANCHOR, STAGE_AXES, STAGE_NAMES, asymmetryMultiplier, checkAsemShape, isFamilyByAmbiguity, ratchetStage, stageFromAxes, AsemShape, INTEGER_SEMANTICS, INTEGER_SEMANTICS_NOTE, delayedSum, fromFixed, immediateSum, maxRelativeDeviation, toFixed, euclidean, fitStandardizer, sameTransformDistance, transform, Standardizer, EIGHT_STEPS, runEightSteps, EightStepResult, StepImplementation, StepSide, StepSpec, StepTrace, EMOTION_DIMENSIONS, buildApprovedConfig, Stage3ApprovedConfig
  - 顶层函数（0）：（无）
- `app/src/core/numeric/regression.ts`
  - 导出（10）：RegressionInputs, regressionIterate(), regressionClosedForm(), regressionCurve(), regressionCurveClosedForm(), regressionIntegerIterate(), regressionIntegerClosedForm(), RegressionRationalPair, regressionRationalIterate(), regressionRationalClosedForm()
  - 顶层函数（8）：regressionIterate(9)@L26, regressionClosedForm(7)@L37, regressionCurve(7)@L46, regressionCurveClosedForm(7)@L55, regressionIntegerIterate(15)@L64, regressionIntegerClosedForm(13)@L81, regressionRationalIterate(17)@L105, regressionRationalClosedForm(16)@L124
- `app/src/core/numeric/rounding.ts`
  - 导出（7）：INTEGER_SEMANTICS, INTEGER_SEMANTICS_NOTE, toFixed(), fromFixed(), delayedSum(), immediateSum(), maxRelativeDeviation()
  - 顶层函数（5）：toFixed(3)@L17, fromFixed(3)@L22, delayedSum(8)@L27, immediateSum(7)@L37, maxRelativeDeviation(10)@L49
- `app/src/core/numeric/structure.ts`
  - 导出（9）：STAGE_NAMES, STAGE_AXES, stageFromAxes(), ratchetStage(), isFamilyByAmbiguity(), ASYMMETRY_ANCHOR, asymmetryMultiplier(), AsemShape, checkAsemShape()
  - 顶层函数（5）：stageFromAxes(21)@L29, ratchetStage(3)@L52, isFamilyByAmbiguity(3)@L60, asymmetryMultiplier(7)@L75, checkAsemShape(3)@L103
- `app/src/core/numeric/undetermined.ts`
  - 导出（12）：UNDETERMINED_INPUTS, UNDETERMINED_INPUT_IDS, UNDETERMINED_CONFIRMATION_NOTE, SUSPENDED_WITH_TRIGGERS, UNIMPLEMENTED_STAGE3, undeterminedSpec(), resolved(), undetermined(), undeterminedBecause(), undeterminedWithReason(), requireNumber(), isUndetermined()
  - 顶层函数（8）：UNDETERMINED_INPUT_IDS(20)@L149, undeterminedSpec(7)@L227, resolved(3)@L236, undetermined(4)@L241, undeterminedBecause(3)@L247, undeterminedWithReason(3)@L252, requireNumber(6)@L260, isUndetermined(3)@L268
- `app/src/core/numeric/vad.ts`
  - 导出（9）：POSITIVE_DIMENSIONS, NEGATIVE_DIMENSIONS, NEUTRAL_DIMENSIONS, FIFTH_PAIR, AROUSAL_LOAD_ORDER, mass(), VadResult, arousal(), composeVad()
  - 顶层函数（3）：mass(22)@L50, arousal(21)@L83, composeVad(22)@L106
- `app/src/core/perception/index.ts`
  - 导出（3）：perceiveTick, perceiveWindow, NeutralModulation
  - 顶层函数（0）：（无）
- `app/src/core/perception/perceive.ts`
  - 导出（4）：PERCEPTION_SHAPE_STATUS, NeutralModulation, perceiveTick(), perceiveWindow()
  - 顶层函数（2）：perceiveTick(11)@L35, perceiveWindow(3)@L48
- `app/src/core/phase-order.ts`
  - 导出（7）：D_INTERNAL_ORDER, PHASE_ORDER, INITIAL_STATE_KEYS, PHASE_SPECS, validatePhaseOrder(), validatePhaseDependencies(), runPhases()
  - 顶层函数（4）：validatePhaseOrder(20)@L94, validatePhaseDependencies(24)@L116, stubResult(4)@L142, runPhases(7)@L148
- `app/src/core/phase.ts`
  - 导出（1）：Phase
  - 顶层函数（0）：（无）
- `app/src/core/plugin/api-surface.ts`
  - 导出（4）：PluginLayer, PluginEmission, PluginEnvironment, PluginModule
  - 顶层函数（0）：（无）
- `app/src/core/plugin/host.ts`
  - 导出（12）：CORE_PATH_PREFIXES, OBSERVATION_PROFILE, shortHash(), targetsCore(), EmissionIntake, EmissionOutcome, MountedPlugin, PluginHost, PluginHostConfig, createPluginHost(), CORE_UNINSTALL_FORMS, attemptCoreUninstalls()
  - 顶层函数（5）：baseSurface(14)@L48, shortHash(10)@L64, targetsCore(9)@L79, createPluginHost(145)@L164, attemptCoreUninstalls(12)@L323
- `app/src/core/plugin/index.ts`
  - 导出（8）：CORE_PATH_PREFIXES, CORE_UNINSTALL_FORMS, OBSERVATION_PROFILE, attemptCoreUninstalls, createPluginHost, shortHash, targetsCore, PluginHost
  - 顶层函数（0）：（无）
- `app/src/core/plugin/layer-capabilities.ts`
  - 导出（6）：LAYER_REQUEST_KINDS, LAYER_CAPABILITIES, LAYER_CAPABILITY_COUNT, NOT_YOUR_LAYER_CODE, allowedRequestKinds(), capabilityOf()
  - 顶层函数（2）：allowedRequestKinds(4)@L47, capabilityOf(4)@L53
- `app/src/core/protection/dimension-wall.ts`
  - 导出（7）：DIMENSION_WALL_SOURCES, WallResult, WallCategory, WallRequest, WallDecision, crossDimensionWall(), WALL_MOTTO
  - 顶层函数（1）：crossDimensionWall(11)@L45
- `app/src/core/protection/index.ts`
  - 导出（13）：PROTECTION_MECHANISMS, REGISTRY_FIELD_NOTE, REGISTRY_NOTE, CallsModel, ProtectionMechanism, Side, DIMENSION_WALL_SOURCES, WALL_MOTTO, crossDimensionWall, WallCategory, WallDecision, WallRequest, WallResult
  - 顶层函数（0）：（无）
- `app/src/core/protection/registry.ts`
  - 导出（6）：Side, CallsModel, ProtectionMechanism, PROTECTION_MECHANISMS, REGISTRY_FIELD_NOTE, REGISTRY_NOTE
  - 顶层函数（0）：（无）
- `app/src/core/provenance.ts`
  - 导出（4）：TEAM_INVENTED_FIELDS_NOTE, INJECTION_FORM_ID, INJECTION_FORM_VERSION, C_SECTION_IMPACT_NOTE
  - 顶层函数（0）：（无）
- `app/src/core/safety/index.ts`
  - 导出（5）：FAIL_CLOSED_RULE, evaluateRules, hashOf, sha256, SafeRule
  - 顶层函数（0）：（无）
- `app/src/core/safety/rules.ts`
  - 导出（6）：FAIL_CLOSED_RULE, SafeRule, SafetyDecision, evaluateRules(), sha256(), hashOf()
  - 顶层函数（3）：evaluateRules(22)@L33, sha256(10)@L57, hashOf(3)@L69
- `app/src/core/shell/index.ts`
  - 导出（3）：ARCHIVE_WRITE_PATHS, presentExpression, presentedLabels
  - 顶层函数（0）：（无）
- `app/src/core/shell/presentation.ts`
  - 导出（3）：ARCHIVE_WRITE_PATHS, presentExpression(), presentedLabels()
  - 顶层函数（2）：presentExpression(7)@L24, presentedLabels(3)@L33
- `app/src/core/shell/trace.ts`
  - 导出（6）：TraceEntry, TraceLedger, recordUsage(), markAbsent(), traceOf(), traceReadings()
  - 顶层函数（4）：recordUsage(15)@L30, markAbsent(12)@L47, traceOf(7)@L61, traceReadings(3)@L70
- `app/src/core/state.ts`
  - 导出（5）：StateUpdate, UpdateInput, UpdateForm, StateRecord, elapsedBetweenRecords()
  - 顶层函数（1）：elapsedBetweenRecords(6)@L83
- `app/src/core/time.ts`
  - 导出（5）：DeltaT, IntervalRule, everyAtLeast(), everyExactly(), elapsedBetweenMarks()
  - 顶层函数（3）：everyAtLeast(3)@L74, everyExactly(3)@L79, elapsedBetweenMarks(3)@L90
- `app/src/core/turn.ts`
  - 导出（4）：TurnInput, TurnDeps, TurnResult, runTurn()
  - 顶层函数（1）：runTurn(23)@L68
- `app/src/core/world/index.ts`
  - 导出（12）：createPrng, seedToState, Prng, selectWeather, WeatherWeight, SHAPE_STUB, SHAPE_STUB_REGISTERED_AS, TICK_SECONDS, ZERO_TOKEN_SCOPE, runWorld, windowDeclaration, WorldRunInputs
  - 顶层函数（0）：（无）
- `app/src/core/world/prng.ts`
  - 导出（3）：seedToState(), Prng, createPrng()
  - 顶层函数（2）：seedToState(14)@L11, createPrng(18)@L35
- `app/src/core/world/weather.ts`
  - 导出（2）：WeatherWeight, selectWeather()
  - 顶层函数（1）：selectWeather(17)@L19
- `app/src/core/world/world.ts`
  - 导出（7）：TICK_SECONDS, SHAPE_STUB, SHAPE_STUB_REGISTERED_AS, ZERO_TOKEN_SCOPE, WorldRunInputs, windowDeclaration(), runWorld()
  - 顶层函数（3）：windowDeclaration(3)@L51, advance(10)@L56, runWorld(34)@L68
- `app/src/plugins/demo-expression/index.ts`
  - 导出（1）：demoExpressionPlugin
  - 顶层函数（0）：（无）
- `app/src/ports/clock.ts`
  - 导出（1）：ClockSource
  - 顶层函数（0）：（无）
- `app/src/ports/index.ts`
  - 导出（0）：（无）
  - 顶层函数（0）：（无）
- `app/src/ports/llm.ts`
  - 导出（1）：Llm
  - 顶层函数（0）：（无）
- `app/src/ports/scheduler.ts`
  - 导出（2）：Cancel, Scheduler
  - 顶层函数（0）：（无）
- `app/src/ports/store.ts`
  - 导出（1）：Store
  - 顶层函数（0）：（无）
- `app/src/types/approved.ts`
  - 导出（4）：ValueTier, ApprovedValue, NotProposedItem, ApprovedValuesFile
  - 顶层函数（0）：（无）
- `app/src/types/archive.ts`
  - 导出（4）：ArchiveBlockId, RequiredBlockId, OptionalBlockId, ArchiveInput
  - 顶层函数（0）：（无）
- `app/src/types/compile.ts`
  - 导出（12）：CheckId, Disposition, ItemKind, ItemValue, CompileItem, CompileOutput, DiffEntry, ComparisonResult, ExtractionTriple, ExtractionRun, StabilityVerdict, ParameterStability
  - 顶层函数（0）：（无）
- `app/src/types/connect.ts`
  - 导出（5）：FlowStage, ProduceToStatePlacement, SectionContinuity, StateDiff, ConnectRecord
  - 顶层函数（0）：（无）
- `app/src/types/evidence.ts`
  - 导出（20）：RangeStatus, ParameterSpec, EvidenceSource, EvidenceDirection, AbstainReason, ConflictPattern, ConflictResolution, SupportEvidence, NoEvidence, ConflictEvidence, PairEvidence, EvidenceEntry, ExtractionRecord, CheckStatus, CheckOutcome, DegenerationMetric, ParameterProduction, ArchiveCheck, ChainOutput, ComparableItem
  - 顶层函数（0）：（无）
- `app/src/types/expression.ts`
  - 导出（4）：ScalarDimension, SentenceLengthInterval, AddressFormChoice, ExpressionProfile
  - 顶层函数（0）：（无）
- `app/src/types/injection.ts`
  - 导出（4）：ArchiveInput, StateInput, InjectionSections, Injection
  - 顶层函数（0）：（无）
- `app/src/types/llm.ts`
  - 导出（3）：LlmRole, LlmMessage, LlmRequest
  - 顶层函数（0）：（无）
- `app/src/types/memory.ts`
  - 导出（9）：MemoryEntry, MemoryConfig, RetrievalOutcome, DiaryState, DiaryAuthor, DiaryEntry, DiaryTriggerRecord, DiarySummaryRow, Stage5RunRecord
  - 顶层函数（0）：（无）
- `app/src/types/model-wiring.ts`
  - 导出（6）：MillisecondSource, WiringCallInput, CallRecord, WiringThresholds, WiringReadings, SourceWiringStatus
  - 顶层函数（0）：（无）
- `app/src/types/numeric.ts`
  - 导出（8）：Resolved, UndeterminedInputSpec, DiscretizationVariant, PhaseId, PhaseSpec, PhaseTraceEntry, PhaseRunResult, FuseBOutcome
  - 顶层函数（0）：（无）
- `app/src/types/plugin.ts`
  - 导出（7）：ObservableLayer, PluginManifest, PluginDecision, LayerObservation, MountRecord, UnmountRecord, CoreUninstallAttempt
  - 顶层函数（0）：（无）
- `app/src/types/security.ts`
  - 导出（9）：PermissionTier, PermissionMark, AuthorityGrant, SecurityDecision, GateToken, BypassAttempt, AscensionInput, Tombstone, ExclusiveGateRecord
  - 顶层函数（0）：（无）
- `app/src/types/shell.ts`
  - 导出（3）：PresentationItem, Presentation, ArchiveFreezeReading
  - 顶层函数（0）：（无）
- `app/src/types/time.ts`
  - 导出（3）：Timestamp, TimeBaseKind, TimeBaseMark
  - 顶层函数（0）：（无）
- `app/src/types/world.ts`
  - 导出（6）：WorldAnchor, WorldTick, WorldState, WorldRunRecord, PerceptionObservation, ImportGraphSnapshot
  - 顶层函数（0）：（无）

## 2 · 检查件头注全文（一句话，未截断）＋ 命中模式

| # | 检查件 | 查什么（未截断） | 头注行 | 写操作命中 | spawn 命中 | 行 |
|---:|---|---|---:|---|---|---:|
| 1 | `app/selfcheck/check-all.mjs` | 统一总闸（task-120；单进程；R-005） | 3 | — | child_process@L62 | 117 |
| 2 | `app/selfcheck/check-apk-build.mjs` | APK 构建的机检（task-148） | 3 | — | child_process@L29, spawnSync@L142 | 263 |
| 3 | `app/selfcheck/check-code-health.mjs` | 代码体检常设化（task-120；单进程；R-005） | 3 | writeFileSync@L196, mkdirSync@L195, rmSync@L194 | — | 284 |
| 4 | `app/selfcheck/check-compile-chain.mjs` | 阶段 2 真实编译链单进程自检(R-005) | 3 | — | — | 194 |
| 5 | `app/selfcheck/check-compile-determinism.mjs` | 阶段 2 单进程自检(R-005) | 3 | — | — | 223 |
| 6 | `app/selfcheck/check-connect.mjs` | 接通(可先做部分)自检(单进程;R-005) | 3 | — | — | 110 |
| 7 | `app/selfcheck/check-dist-sync.mjs` | dist 与 src 一一对应检查(团队规矩) | 3 | — | — | 92 |
| 8 | `app/selfcheck/check-extract-nonempty.mjs` | 「②抽取产出非空且为真」的机检（task-57；单进程；R-005） | 3 | — | — | 100 |
| 9 | `app/selfcheck/check-init-world.mjs` | S1b「世界·场景」＋ C7 四步 的机检（task-164；单进程；R-005） | 3 | writeFileSync@L534, mkdirSync@L540, rmSync@L539 | child_process@L67, spawnSync@L498 | 763 |
| 10 | `app/selfcheck/check-injection-form.mjs` | R7 机检(单进程) | 3 | — | — | 137 |
| 11 | `app/selfcheck/check-lan-binding.mjs` | 私网可达性（LAN）与 C5 守卫的机检（task-139；单进程；R-005） | 3 | — | — | 102 |
| 12 | `app/selfcheck/check-layer-capabilities.mjs` | 逐层能力档位的机检（task-133；单进程；R-005） | 3 | — | — | 96 |
| 13 | `app/selfcheck/check-local-service.mjs` | 本机服务与 UI 接口面的机检（task-107；单进程；R-005） | 3 | — | — | 100 |
| 14 | `app/selfcheck/check-mobile-client.mjs` | 手机端客户端 v0 的机检（task-117；单进程；R-005） | 3 | — | — | 106 |
| 15 | `app/selfcheck/check-mobile-package-prep.mjs` | 手机端 v0.1「可打包化准备」的机检（task-129；单进程；R-005） | 3 | — | — | 112 |
| 16 | `app/selfcheck/check-param-ranges.mjs` | 31 项「区间／带／枚举」的机检（task-67；单步；R-005） | 3 | — | — | 173 |
| 17 | `app/selfcheck/check-plugin-trace.mjs` | 洞②接线（插件痕迹）的机检（task-100；单进程；R-005） | 3 | — | — | 96 |
| 18 | `app/selfcheck/check-q004.mjs` | 收尾 + 闭环① 自检(单进程;R-005) | 3 | — | — | 145 |
| 19 | `app/selfcheck/check-service-composition.mjs` | "声明的读/写面必须真的挂载"（task-159；单进程） | 3 | — | — | 144 |
| 20 | `app/selfcheck/check-shell.mjs` | 后段 P1／P2／P3／P4／P5／P6 自检(单进程;R-005) | 3 | — | — | 124 |
| 21 | `app/selfcheck/check-stage1-loop.mjs` | 阶段 1 单进程自检(团队规则 R-005) | 3 | — | — | 194 |
| 22 | `app/selfcheck/check-stage3.mjs` | 阶段 3 单进程自检(R-005) | 3 | — | — | 352 |
| 23 | `app/selfcheck/check-stage35.mjs` | 依恋类型形状层的机检（task-35；单进程；R-005） | 3 | — | — | 116 |
| 24 | `app/selfcheck/check-stage3b.mjs` | 阶段 3 第二轮(task-46)单进程自检 | 3 | writeFileSync@L95, rmSync@L102 | — | 482 |
| 25 | `app/selfcheck/check-stage4.mjs` | 阶段 4 单进程自检(R-005) | 3 | writeFileSync@L157, mkdirSync@L156, rmSync@L166 | — | 188 |
| 26 | `app/selfcheck/check-stage5.mjs` | 阶段 5 单进程自检(R-005) | 3 | — | — | 179 |
| 27 | `app/selfcheck/check-stage6.mjs` | 阶段 6 接线代码自检(单进程;R-005) | 3 | — | — | 325 |
| 28 | `app/selfcheck/check-stage8.mjs` | 阶段 8 可判部分自检(单进程;R-005) | 3 | — | — | 214 |
| 29 | `app/selfcheck/check-stage9-repeat.mjs` | 反复装卸实测的机检（task-16；单进程；R-005） | 3 | — | — | 77 |
| 30 | `app/selfcheck/check-stage9.mjs` | 阶段 9 功能模块层自检(单进程;R-005) | 3 | — | — | 89 |
| 31 | `app/selfcheck/check-time-contract.mjs` | 单进程自检(团队规则 R-005) | 3 | — | — | 119 |
| 32 | `app/selfcheck/check-turn-model.mjs` | 对话一轮：模型可选（默认 stub；--model local＝测试路径）（task-163） | 3 | — | child_process@L19, spawnSync@L29 | 70 |
| 33 | `app/selfcheck/check-ui-shell.mjs` | PC 端壳的机检（task-112；单进程；R-005） | 3 | — | — | 141 |
| 34 | `app/selfcheck/check-wall-emission.mjs` | 洞①接线（插件产出过次元壁）的机检（task-102；单进程；R-005） | 3 | — | — | 92 |
| 35 | `app/selfcheck/convert-standard-sample.mjs` | 把标准样本转成编译输入格式(task-46 第三件) | 3 | writeFileSync@L136 | — | 199 |
| 36 | `app/selfcheck/extract-real-model-record.mjs` | 把 真模型留档转成机器可读副本(task-76) | 3 | writeFileSync@L82 | — | 85 |
| 37 | `app/selfcheck/import-graph.mjs` | 依赖图快照运行器(阶段 4 取证,R-015) | 3 | writeFileSync@L37 | — | 39 |
| 38 | `app/selfcheck/lib/import-graph.mjs` | 依赖图快照(阶段 4;取证用,R-015) | 3 | — | — | 159 |
| 39 | `app/selfcheck/tolerance.mjs` | 验收层的容差常量（全仓库唯一一处定义） | 3 | — | — | 17 |
| 40 | `app/verify/accept-time-contract.mjs` | verifier 自写的单进程独立验收脚本（R-005：单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 95 |
| 41 | `app/verify/apply-parse-guards.mjs` | 一次性 codemod：给「解析／扫描型」脚本插入 L-57 护栏。 | 3 | writeFileSync@L45 | — | 50 |
| 42 | `app/verify/check-apk-v0.mjs` | task-147 独立复核仪器（verifier 自建） | 3 | — | — | 128 |
| 43 | `app/verify/check-attachment-shape.mjs` | task-40 独立验收仪器（verifier 自建，不引用 check-stage35.mjs） | 3 | — | — | 200 |
| 44 | `app/verify/check-b5-b6.mjs` | verifier 自写的结构性交叉检查（单进程、不 spawn、不用测试运行器；R-005）。 | 4 | — | — | 121 |
| 45 | `app/verify/check-expert-methods.mjs` | 对 team/research/methods-01.md 的形式与可回查性机械核验（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 138 |
| 46 | `app/verify/check-extract-real.mjs` | task-59 独立核仪器（verifier 自建；不引用 check-extract-nonempty.mjs） | 3 | — | — | 143 |
| 47 | `app/verify/check-init-visibility.mjs` | task-48 独立核仪器（verifier 自建；不引用 archivist 的脚本） | 3 | — | — | 156 |
| 48 | `app/verify/check-layer-capabilities.mjs` | task-135 独立复核仪器（verifier 自建；不引 check-layer-capabilities.mjs） | 3 | — | — | 94 |
| 49 | `app/verify/check-mobile-client-independent.mjs` | task-119 独立复核仪器（verifier 自建；不引 check-mobile-client.mjs） | 3 | — | — | 101 |
| 50 | `app/verify/check-mobile-package-prep.mjs` | task-130 独立复核仪器（verifier 自建；不引 check-mobile-package-prep.mjs） | 3 | — | — | 147 |
| 51 | `app/verify/check-mobile-reads.mjs` | task-152 独立复核仪器（verifier 自建；不引 被检检查器的实现） | 3 | — | — | 125 |
| 52 | `app/verify/check-mobile-samples.mjs` | task-162 独立复核仪器（verifier 自建） | 3 | — | — | 96 |
| 53 | `app/verify/check-mobile-shell-fix.mjs` | task-158 独立复核仪器（verifier 自建） | 3 | — | — | 102 |
| 54 | `app/verify/check-pair-qr-exemption.mjs` | task-132 独立复核仪器（verifier 自建；不引 app/selfcheck/check-mobile-package-prep.mjs） | 3 | rmSync@L69 | child_process@L65, spawnSync@L70 | 271 |
| 55 | `app/verify/check-param-ranges.mjs` | task-68 独立核仪器（verifier 自建；不引 app/selfcheck/check-param-ranges.mjs 的实现） | 3 | — | — | 212 |
| 56 | `app/verify/check-runtime.mjs` | 独立运行时验收（verifier 自写）—— 单进程、不 spawn、不用测试运行器（R-005）。 | 4 | — | — | 69 |
| 57 | `app/verify/check-service-composition-161.mjs` | task-161 独立复核仪器（verifier 自建；不引 被检检查器实现） | 3 | — | — | 94 |
| 58 | `app/verify/check-stage1-abd.mjs` | verifier 自写的阶段 1 A/B/D 独立验收（单进程、不 spawn、不用测试运行器）。 | 3 | — | — | 169 |
| 59 | `app/verify/check-stage1-c-confirm.mjs` | C 段确认轮的机械判定（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 94 |
| 60 | `app/verify/check-stage1-c-real-pipeline.mjs` | C 段「真实管线对照」的机械判定（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 71 |
| 61 | `app/verify/check-stage1-c-rerun.mjs` | C 段两次实验的辅助度量（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 83 |
| 62 | `app/verify/check-stage1-c.mjs` | verifier 对 C 段（回答差异） 的机械度量（单进程、不 spawn）。 | 3 | — | — | 76 |
| 63 | `app/verify/check-stage1-r5.mjs` | verifier 独立复核 R5（单进程、不 spawn、不用测试运行器）。 | 3 | — | — | 60 |
| 64 | `app/verify/check-stage1-r6.mjs` | verifier 独立复核 R6（单进程可执行；禁测试运行器、禁 spawn）。 | 3 | — | child_process@L57, exec@L59 | 93 |
| 65 | `app/verify/check-stage101.mjs` | task-101 复验（结构 ＋ 计数口径 ＋ 档位；verifier 自写；单进程） | 3 | — | — | 112 |
| 66 | `app/verify/check-stage2-consistency.mjs` | verifier 自写的阶段 2 一致性独立验收（单进程、不 spawn、不用测试运行器；R-005）。 | 4 | — | — | 123 |
| 67 | `app/verify/check-stage2-no-invented-values.mjs` | （v2） | 3 | — | — | 149 |
| 68 | `app/verify/check-stage2-r2-no-synthesis.mjs` | verifier 独立复核：没有任何自造数值或合成规则实现（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 141 |
| 69 | `app/verify/check-stage2-r2.mjs` | 阶段 2 第二轮 · verifier 自写的独立判定（单进程、不 spawn、不用测试运行器；R-005） | 4 | — | — | 232 |
| 70 | `app/verify/check-stage3-v9-freeze.mjs` | 批次第 9 版 freeze 部分针对性复核 | 3 | writeFileSync@L87 | — | 155 |
| 71 | `app/verify/check-stage3.mjs` | 阶段 3 独立验收的机械部分（items 3–8） | 3 | writeFileSync@L68 | — | 195 |
| 72 | `app/verify/check-stage4.mjs` | 阶段 4 独立验收（verifier 自写；单进程；R-005） | 3 | writeFileSync@L67, mkdirSync@L21 | — | 110 |
| 73 | `app/verify/check-stage5-undue.mjs` | task-64 补核：undueSegmentResult 是否作为产出读数在场 | 3 | — | — | 48 |
| 74 | `app/verify/check-stage5.mjs` | 阶段 5 独立验收（verifier 自写；单进程；R-005） | 3 | — | — | 107 |
| 75 | `app/verify/check-stage6-v2.mjs` | task-79 更新版验收（verifier 自写；单进程） | 3 | — | — | 131 |
| 76 | `app/verify/check-stage6.mjs` | 阶段 6 接线段 独立验收（task-74；verifier 自写；单进程） | 3 | — | child_process@L81 | 116 |
| 77 | `app/verify/check-stage61-p1.mjs` | task-65 独立验收（task-61 的 P1） | 3 | — | — | 85 |
| 78 | `app/verify/check-stage68-p3.mjs` | task-68 独立验收（task-61 的 P3） | 3 | — | — | 80 |
| 79 | `app/verify/check-stage70-ids.mjs` | task-70 针对性复核（只核那 3 条 idAuthority） | 3 | — | — | 70 |
| 80 | `app/verify/check-stage77.mjs` | task-77 阶段 6 收官段验收（verifier 自写；单进程） | 3 | — | — | 107 |
| 81 | `app/verify/check-stage82.mjs` | task-82 阶段 8 可判部分验收（verifier 自写；单进程） | 3 | — | — | 131 |
| 82 | `app/verify/check-stage83.mjs` | task-83 阶段 8 退修复核（verifier 自写；单进程） | 3 | writeFileSync@L84, mkdirSync@L83 | — | 145 |
| 83 | `app/verify/check-stage84.mjs` | task-84 复验（verifier 自写；单进程） | 3 | — | — | 111 |
| 84 | `app/verify/check-stage86.mjs` | task-86 复验（只核两条；verifier 自写；单进程） | 3 | — | — | 72 |
| 85 | `app/verify/check-stage89.mjs` | task-89 阶段 9 独立验收（verifier 自写；单进程、不 spawn） | 3 | — | child_process@L34 | 102 |
| 86 | `app/verify/check-stage92.mjs` | task-92 接通（可先做部分）验收（verifier 自写；单进程、不 spawn） | 3 | — | — | 110 |
| 87 | `app/verify/check-stage93.mjs` | task-93 复验（只核两处；verifier 自写；单进程、不 spawn） | 3 | — | — | 83 |
| 88 | `app/verify/check-stage96.mjs` | task-96 后段 P1–P6 独立验收（verifier 自写；单进程、不 spawn） | 3 | writeFileSync@L90, mkdirSync@L89 | — | 141 |
| 89 | `app/verify/check-stage99.mjs` | task-99 独立验收（D3 留档 ＋ Q-004 落地；verifier 自写；单进程、不 spawn） | 3 | — | — | 99 |
| 90 | `app/verify/check-static.mjs` | 独立静态验收（verifier 自写，独立于实现者任何脚本）—— 单进程、不 spawn、不用测试运行器（R-005）。 | 4 | — | — | 237 |
| 91 | `app/verify/check-task139-split-independent.mjs` | task-139 的独立复核仪器（task-141；verifier 另写；单进程 R-005） | 3 | — | — | 333 |
| 92 | `app/verify/check-task58-findings.mjs` | task-61 独立核仪器（verifier 自建；不引用 archivist/dev-core 的脚本） | 3 | — | — | 141 |
| 93 | `app/verify/check-ui-api-service.mjs` | task-110 独立复核仪器（verifier 自建；不引 check-local-service.mjs） | 3 | — | — | 144 |
| 94 | `app/verify/check-ui-shell-independent.mjs` | task-113 独立复核仪器（verifier 自建；不引 check-ui-shell.mjs） | 3 | — | — | 103 |
| 95 | `app/verify/check-ui-shell-step3-r2.mjs` | task-127 独立复核仪器（verifier 自建；不引 check-ui-shell.mjs） | 3 | — | — | 104 |
| 96 | `app/verify/check-ui-shell-step3.mjs` | task-124 独立复核仪器（verifier 自建；不引 check-ui-shell.mjs） | 3 | — | — | 92 |
| 97 | `app/verify/check-ui-shell-task114.mjs` | task-115 独立复核仪器（verifier 自建；不引 check-ui-shell.mjs） | 3 | — | — | 98 |
| 98 | `app/verify/check-ui-spec.mjs` | team/spec-ui.md §3（C1–C7）独立验收仪器（verifier 自建） | 3 | — | — | 300 |
| 99 | `app/verify/check-values-proposal-r2-incr.mjs` | 增量复核（三项）：①计数是否只剩一套数字 ②事实栏引用是否按 Lead 新口径合规 ③§八 是否全量覆盖正文引用。 | 4 | — | — | 147 |
| 100 | `app/verify/check-values-proposal-r2.mjs` | 第二版数值提案的机械核验（单进程、不 spawn、不用测试运行器）。只核形式与约束。 | 4 | — | — | 148 |
| 101 | `app/verify/check-values-proposal-r3.mjs` | 第三版增量复核（三项）：①计数只剩一套数字 ②事实栏引用合规（Lead 统一口径）③§八 全量覆盖 + 第三列不含内容。 | 4 | — | — | 154 |
| 102 | `app/verify/check-values-proposal.mjs` | 对 team/values-proposal-stage3.md 的机械界内自检（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 62 |
| 103 | `app/verify/diag-heading-match.mjs` | 成因对齐实测（task-45 补充）：CRLF / 行尾锚定 / 正则差异 三者到底各起什么作用。 | 4 | — | — | 65 |
| 104 | `app/verify/out/task139-indep.round1-instrument.mjs` | task-139 的独立复核仪器（task-141；verifier 另写；单进程 R-005） | 3 | — | — | 352 |
| 105 | `app/verify/parse-guard.mjs` | 解析条数护栏（团队规则 L-57 / R9） | 3 | — | — | 36 |
| 106 | `app/verify/stage1-c-confirm-build.mjs` | C 段确认轮的注入构造与提示构造（verifier 自写；单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 80 |
| 107 | `app/verify/stage1-c-real-pipeline-build.mjs` | C 段「真实管线对照」的取件与机械复核（单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 107 |
| 108 | `app/verify/stage1-c-rerun-build.mjs` | C 段重跑的注入构造与提示构造（verifier 自写；单进程、不 spawn、不用测试运行器）。 | 4 | — | — | 79 |
| 109 | `app/verify/task171-fp.mjs` | 未载 | — | — | child_process@L6 | 96 |
| 110 | `app/verify/task176-freeze.mjs` | 未载 | — | — | — | 79 |
| 111 | `app/verify/task176-independent.mjs` | verifier 自建独立仪器（task-176；R-020：实现者自检不算数） | 3 | — | — | 182 |
| 112 | `app/verify/task176-params-and-structure.mjs` | verifier 自建（task-176） | 3 | — | — | 161 |

