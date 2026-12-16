import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Eye, FolderOpen, Pencil, PhoneOutgoing, Upload, UserMinus } from "lucide-react";
import { keepPreviousData } from "@tanstack/react-query";
import { trpc } from "../lib/trpc.js";
import { useI18n } from "../lib/i18n.js";
import { formatRelativeDate } from "../lib/relativeDate.js";
import { formatPhone } from "./gestionFormat.js";
import {
  useCurrencySymbol,
  useMoney,
  useWorkspaceCurrency,
  useWorkspaceTimezone
} from "../lib/useWorkspaceCurrency.js";
import { DataTable, TableCellStack } from "../components/ui/data-table.js";
import { Button } from "../components/ui/button.js";
import { DetailHeader } from "../components/detail-header.js";
import { Breadcrumb } from "../components/ui/breadcrumb.js";
import { Drawer } from "../components/ui/drawer.js";
import { Accordion } from "../components/ui/accordion.js";
import { CsvSyncModal } from "../components/portfolios/CsvSyncModal.js";
import { ReachOutModal } from "../components/portfolios/ReachOutModal.js";
import {
  EditContactDrawer,
  type EditableAccount
} from "../components/portfolios/EditContactDrawer.js";
import {
  RemoveAccountDialog,
  type RemovableAccount
} from "../components/portfolios/RemoveAccountDialog.js";
import { BulkReachOutModal } from "../components/portfolios/BulkReachOutModal.js";
import { RowActionsMenu, type RowAction } from "../components/ui/row-actions-menu.js";

const PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 300;

export function PortfolioDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useI18n();
  // wsCurrency (the raw currency code) is still needed for the ReachOutModal's outreach
  // preview below; money() is the shared workspace-locale formatter for this page's tables.
  const wsCurrency = useWorkspaceCurrency();
  const money = useMoney();
  const currencySymbol = useCurrencySymbol();
  const timeZone = useWorkspaceTimezone();
  const [page, setPage] = useState(1);
  const [showSync, setShowSync] = useState(false);
  const [reachOut, setReachOut] = useState<Record<string, unknown> | null>(null);
  const [viewDetail, setViewDetail] = useState<Record<string, unknown> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState<EditableAccount | null>(null);
  const [removing, setRemoving] = useState<(RemovableAccount & { id: string }) | null>(null);
  // What the box shows, and the text the server was last asked for.
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const text = searchText.trim();
    if (text === search) return;
    const timer = setTimeout(() => {
      setSearch(text);
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText, search]);

  const portfolio = trpc.portfolios.get.useQuery({ id: id! });
  const accounts = trpc.portfolios.listAccounts.useQuery(
    {
      portfolioId: id!,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      search: search || undefined
    },
    { placeholderData: keepPreviousData }
  );
  const utils = trpc.useUtils();

  const updateAccount = trpc.portfolios.updateAccount.useMutation({
    onSuccess: (saved) => {
      setEditing((open) => (open?.externalId === saved.externalId ? null : open));
      utils.portfolios.listAccounts.invalidate({ portfolioId: id! });
    }
  });
  const removeAccount = trpc.portfolios.syncAccounts.useMutation({
    onMutate: () => removing?.id,
    onSuccess: (_result, _input, removedId) => {
      // Bulk contact doesn't check for archived accounts: a removed one must not stay ticked.
      setSelected((ids) => ids.filter((accountId) => accountId !== removedId));
      setRemoving((open) => (open?.id === removedId ? null : open));
      utils.portfolios.get.invalidate({ id: id! });
      utils.portfolios.listAccounts.invalidate({ portfolioId: id! });
      utils.recovery.invalidate();
    }
  });

  const items = accounts.data?.items ?? [];
  const total = accounts.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const loaded = accounts.isSuccess && !accounts.isPlaceholderData;
  const noMatch = loaded && total === 0 && search !== "";

  // Removing the last account of the last page leaves it empty: show the one before it.
  useEffect(() => {
    if (loaded && page > totalPages) setPage(totalPages);
  }, [loaded, page, totalPages]);

  const count = (key: "activeAccounts" | "accounts", n: number) =>
    t(`portfolios.detail.${key}.${n === 1 ? "one" : "other"}`).replace(
      "{count}",
      n.toLocaleString()
    );
  const p = portfolio.data;
  // One facts line from the portfolio record: mono client id, then counts, balance and the
  // last sync ("Sincronizada hace 2 horas"); a portfolio never synced reads 0, a zero balance
  // and "Nunca sincronizada". Nothing renders until the record loads.
  const synced = p
    ? p.lastSyncedAt
      ? t("portfolios.detail.synced").replace(
          "{when}",
          formatRelativeDate(p.lastSyncedAt, language).toLocaleLowerCase(language)
        )
      : t("portfolios.lastSynced.never")
    : null;
  const facts = p ? (
    <span>
      <span className="font-mono text-xs">{p.clientId}</span>
      {" · "}
      {[
        count("activeAccounts", p.accountCount ?? 0),
        t("portfolios.detail.balance").replace("{amount}", money(p.totalOutstandingBalance ?? 0)),
        synced
      ].join(" · ")}
    </span>
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb
        items={[{ label: t("portfolios.title"), href: "/portfolios" }, { label: p?.name ?? "…" }]}
      />
      <DetailHeader
        icon={<FolderOpen />}
        title={p?.name ?? "…"}
        meta={facts ?? undefined}
        actions={
          <Button onClick={() => setShowSync(true)} disabled={!p}>
            <Upload className="h-4 w-4" />
            {t("portfolios.actions.sync")}
          </Button>
        }
      />

      <DataTable
        data={items as Record<string, unknown>[]}
        keyField="id"
        searchable={true}
        searchPlaceholder={t("portfolios.detail.searchPlaceholder")}
        searchValue={searchText}
        onSearchChange={setSearchText}
        searchClassName="w-80"
        emptyMessage={
          accounts.isError ? (
            <div className="flex flex-col items-center gap-3">
              {t("portfolios.detail.loadError")}
              <Button variant="outline" onClick={() => accounts.refetch()}>
                {t("common.retry")}
              </Button>
            </div>
          ) : noMatch ? (
            t("portfolios.detail.noMatch").replace("{query}", () => search)
          ) : loaded ? undefined : (
            t("common.loading")
          )
        }
        toolbarEnd={
          accounts.data && (
            <span className="text-[13px] text-fg-muted">{count("accounts", total)}</span>
          )
        }
        rowHeight={60}
        pageSize={PAGE_SIZE}
        itemLabel={t("portfolios.detail.itemLabel")}
        selectable
        getRowId={(r) => r.id as string}
        selectedIds={selected}
        onSelectionChange={setSelected}
        bulkActions={
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            {t("portfolios.bulk.action")}
          </Button>
        }
        page={page}
        totalPages={totalPages}
        totalRecords={noMatch || !accounts.data ? undefined : total}
        onPageChange={setPage}
        columns={[
          // `preferredLanguage` is kept on the record as a reserved field for future
          // language-aware routing, but intentionally not shown in the console table.
          {
            key: "fullName",
            header: t("portfolios.detail.col.name"),
            render: (r) => (
              <TableCellStack
                title={String(r.fullName ?? "—")}
                sub={[r.externalId, formatPhone(r.phone as string | null)]
                  .filter(Boolean)
                  .join(" · ")}
              />
            )
          },
          {
            key: "outstandingBalance",
            header: t("portfolios.detail.col.balance"),
            render: (r) => money(r.outstandingBalance as number),
            mono: true,
            width: 160
          },
          {
            key: "daysPastDue",
            header: t("portfolios.detail.col.dpd"),
            render: (r) => String(r.daysPastDue),
            mono: true,
            width: 150
          },
          {
            key: "id",
            header: "",
            align: "right",
            width: 40,
            render: (r) => {
              const items: RowAction[] = [
                {
                  label: t("portfolios.reachOut.action"),
                  icon: PhoneOutgoing,
                  onClick: () => setReachOut(r)
                },
                {
                  label: t("portfolios.detail.viewDetail"),
                  icon: Eye,
                  onClick: () => setViewDetail(r)
                },
                {
                  label: t("portfolios.contact.edit"),
                  icon: Pencil,
                  onClick: () => {
                    updateAccount.reset();
                    setEditing(r as unknown as EditableAccount);
                  }
                },
                {
                  label: t("portfolios.remove.action"),
                  icon: UserMinus,
                  variant: "destructive",
                  onClick: () => {
                    removeAccount.reset();
                    setRemoving(r as unknown as RemovableAccount & { id: string });
                  }
                }
              ];
              return <RowActionsMenu items={items} />;
            }
          }
        ]}
      />

      {viewDetail && (
        <Drawer
          open
          onClose={() => setViewDetail(null)}
          title={String(viewDetail.fullName ?? "—")}
          subtitle={<span className="font-mono">{String(viewDetail.externalId ?? "")}</span>}
        >
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
            {[
              [t("portfolios.detail.col.balance"), money(viewDetail.outstandingBalance as number)],
              [t("portfolios.detail.col.dpd"), String(viewDetail.daysPastDue ?? "—")],
              [t("gestiones.detail.phone"), formatPhone(viewDetail.phone as string | null) ?? "—"],
              [t("gestiones.detail.email"), String(viewDetail.email ?? "—")]
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-xs text-fg-muted">{label}</dt>
                <dd className="font-mono text-sm text-fg">{value}</dd>
              </div>
            ))}
          </dl>

          <Accordion
            items={[
              {
                id: "raw",
                title: t("portfolios.detail.viewMetadata"),
                content: (
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs text-fg-muted">
                    {JSON.stringify(
                      Object.fromEntries(
                        Object.entries(viewDetail).filter(
                          ([key]) =>
                            !["outstandingBalance", "daysPastDue", "phone", "email"].includes(key)
                        )
                      ),
                      null,
                      2
                    )}
                  </pre>
                )
              }
            ]}
          />
        </Drawer>
      )}

      {editing && (
        <EditContactDrawer
          account={editing}
          money={money}
          isPending={updateAccount.isPending}
          error={updateAccount.isError ? t("portfolios.contact.saveError") : null}
          onClose={() => setEditing(null)}
          onSave={(input) => updateAccount.mutate(input)}
        />
      )}

      {removing && (
        <RemoveAccountDialog
          account={removing}
          portfolioName={p?.name ?? ""}
          money={money}
          currency={currencySymbol}
          timeZone={timeZone}
          isPending={removeAccount.isPending}
          error={removeAccount.isError ? t("portfolios.remove.error") : null}
          onClose={() => setRemoving(null)}
          onRemove={({ exit, payment }) =>
            removeAccount.mutate({
              portfolioId: id!,
              mode: "UPDATE_EXISTING",
              rows: [],
              exits: [exit],
              ...(payment ? { payments: [payment] } : {})
            })
          }
        />
      )}

      {reachOut && portfolio.data && (
        <ReachOutModal
          account={
            reachOut as Record<string, unknown> & {
              id: string;
              fullName: string;
              phone?: string | null;
              email?: string | null;
            }
          }
          portfolio={{ currency: wsCurrency }}
          onClose={() => setReachOut(null)}
          onSuccess={() => {
            setReachOut(null);
            utils.portfolios.listAccounts.invalidate({ portfolioId: id! });
          }}
        />
      )}

      {bulkOpen && (
        <BulkReachOutModal
          accountIds={selected}
          onClose={() => setBulkOpen(false)}
          onSuccess={() => {
            setBulkOpen(false);
            setSelected([]);
            utils.portfolios.listAccounts.invalidate({ portfolioId: id! });
          }}
        />
      )}

      {showSync && portfolio.data && (
        <CsvSyncModal
          portfolio={{ id: portfolio.data.id, name: portfolio.data.name }}
          onClose={() => setShowSync(false)}
          onSuccess={() => {
            setShowSync(false);
            utils.portfolios.get.invalidate({ id: id! });
            utils.portfolios.listAccounts.invalidate({ portfolioId: id! });
            utils.recovery.invalidate();
          }}
        />
      )}
    </div>
  );
}
