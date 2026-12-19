"use client";

import { useEffect, useState } from "react";
import { Loader2, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { FilterPills } from "@/components/ui/filter-pills";
import { PaginationFooter } from "@/components/ui/pagination";
import { TableEmptyRow } from "@/components/ui/empty-state";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/cn";
import { describeSomaliPhone } from "@/lib/somali-phone";
import * as api from "@/lib/api-client";
import type { Role, User } from "@/lib/types";

const PAGE_SIZE = 10;

export function ManageUsers({ currentUser }: { currentUser: User }) {
  const { t } = useLanguage();
  const [roleFilter, setRoleFilter] = useState<Role | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<api.Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [toDelete, setToDelete] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const roleFilters: { label: string; value: Role | "ALL" }[] = [
    { label: t("dashboard.admin.manageUsers.filterAll"), value: "ALL" },
    { label: t("dashboard.admin.manageUsers.filterTenants"), value: "TENANT" },
    { label: t("dashboard.admin.manageUsers.filterBusinesses"), value: "BUSINESS" },
    { label: t("dashboard.admin.manageUsers.filterAdmins"), value: "SUPER_ADMIN" },
  ];

  // Fetch the user list whenever the filter, page, or a mutation-triggered
  // refresh changes. setState calls live inside the promise callbacks (not
  // synchronously in the effect body) so a refetch doesn't cascade renders.
  useEffect(() => {
    let cancelled = false;

    api
      .listUsers({ role: roleFilter === "ALL" ? undefined : roleFilter, page, limit: PAGE_SIZE })
      .then((result) => {
        if (cancelled) return;
        setUsers(result.users);
        setPagination(result.pagination);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof api.ApiClientError ? err.message : "Unable to load users right now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roleFilter, page, refreshIndex]);

  function changeFilter(value: Role | "ALL") {
    setRoleFilter(value);
    setPage(1);
  }

  async function handleToggleStatus(user: User) {
    setPendingId(user._id);
    setError(null);
    try {
      await api.updateUserStatus(user._id, !user.isActive);
      setRefreshIndex((i) => i + 1);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : "Unable to update user status.");
    } finally {
      setPendingId(null);
    }
  }

  async function handleRoleChange(user: User, role: Role) {
    if (role === user.role) return;
    setPendingId(user._id);
    setError(null);
    try {
      await api.updateUserRole(user._id, role);
      setRefreshIndex((i) => i + 1);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : "Unable to update user role.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Card padded={false}>
      <div className="border-b border-zinc-100 p-5">
        <CardHeader
          title={t("dashboard.admin.manageUsers.title")}
          subtitle={t("dashboard.admin.manageUsers.subtitle")}
          actions={<FilterPills options={roleFilters} value={roleFilter} onChange={changeFilter} />}
        />
      </div>

      {error && (
        <div className="p-5 pb-0">
          <Alert variant="error">{error}</Alert>
        </div>
      )}
      {notice && (
        <div className="p-5 pb-0">
          <Alert variant="success">{notice}</Alert>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-400">
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colUser")}</th>
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colPhone")}</th>
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colRole")}</th>
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colStatus")}</th>
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colVerified")}</th>
              <th className="px-5 py-3 font-medium">{t("dashboard.admin.manageUsers.colJoined")}</th>
              <th className="px-5 py-3 font-medium text-right">{t("dashboard.admin.manageUsers.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50">
            {loading ? (
              <TableEmptyRow icon={Loader2} message={t("dashboard.admin.manageUsers.loading")} colSpan={7} spin />
            ) : users.length === 0 ? (
              <TableEmptyRow icon={Users} message={t("dashboard.admin.manageUsers.empty")} colSpan={7} />
            ) : (
              users.map((user) => {
                const isSelf = user._id === currentUser._id;
                const isPending = pendingId === user._id;
                const phone = describeSomaliPhone(user.phone);

                return (
                  <tr key={user._id} className="align-middle transition-colors hover:bg-zinc-50/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
                          {user.firstName[0]}
                          {user.lastName[0]}
                        </span>
                        <div>
                          <p className="font-medium text-zinc-900">
                            {user.firstName} {user.lastName}
                            {isSelf && (
                              <span className="ml-2 text-xs font-normal text-zinc-400">
                                {t("dashboard.admin.manageUsers.you")}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-zinc-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-zinc-900">{phone.formatted}</p>
                      {phone.provider && (
                        <span className="mt-1 inline-block">
                          <Badge tone="emerald">{phone.provider}</Badge>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={user.role}
                        disabled={isSelf || isPending}
                        onChange={(e) => handleRoleChange(user, e.target.value as Role)}
                        className={cn(
                          "rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-700 outline-none",
                          "focus:border-rose-500 focus:ring-2 focus:ring-rose-100",
                          (isSelf || isPending) && "cursor-not-allowed opacity-60"
                        )}
                      >
                        <option value="TENANT">{t("common.roleTenant")}</option>
                        <option value="BUSINESS">{t("common.roleBusiness")}</option>
                        <option value="SUPER_ADMIN">{t("common.roleAdmin")}</option>
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge isActive={user.isActive} />
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      {user.isEmailVerified ? t("common.yes") : t("common.no")}
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          disabled={isSelf || isPending}
                          loading={isPending}
                          onClick={() => handleToggleStatus(user)}
                        >
                          {user.isActive
                            ? t("dashboard.admin.manageUsers.suspend")
                            : t("dashboard.admin.manageUsers.activate")}
                        </Button>
                        <button
                          type="button"
                          onClick={() => {
                            setNotice(null);
                            setToDelete(user);
                          }}
                          disabled={isSelf || isPending || user.role === "SUPER_ADMIN"}
                          title={
                            user.role === "SUPER_ADMIN" && !isSelf
                              ? t("dashboard.admin.manageUsers.deleteAdminHint")
                              : t("dashboard.admin.manageUsers.delete")
                          }
                          aria-label={t("dashboard.admin.manageUsers.deleteUser", {
                            name: `${user.firstName} ${user.lastName}`,
                          })}
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-200 disabled:hover:bg-transparent disabled:hover:text-zinc-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <PaginationFooter
          pagination={pagination}
          page={page}
          onPageChange={setPage}
          label={t("dashboard.admin.manageUsers.pageOf", {
            page: pagination.page,
            pages: pagination.pages,
            total: pagination.total,
          })}
          previousLabel={t("common.previous")}
          nextLabel={t("common.next")}
        />
      )}

      {toDelete && (
        <DeleteUserDialog
          user={toDelete}
          onClose={() => setToDelete(null)}
          onDeleted={(deletedListings) => {
            setNotice(
              t("dashboard.admin.manageUsers.deleted", {
                name: `${toDelete.firstName} ${toDelete.lastName}`,
                count: deletedListings,
              }),
            );
            setToDelete(null);
            setRefreshIndex((i) => i + 1);
          }}
        />
      )}
    </Card>
  );
}

/**
 * Confirms a permanent delete. Shows how many listings go with the account,
 * and asks the admin to type the account's email so it can't be done by a slip.
 */
function DeleteUserDialog({
  user,
  onClose,
  onDeleted,
}: {
  user: User;
  onClose: () => void;
  onDeleted: (deletedListings: number) => void;
}) {
  const { t } = useLanguage();
  const [count, setCount] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim().toLowerCase() === user.email.toLowerCase();
  const name = `${user.firstName} ${user.lastName}`;

  useEffect(() => {
    let cancelled = false;
    api
      .getUserListingsCount(user._id)
      .then((r) => !cancelled && setCount(r.count))
      .catch(() => !cancelled && setCount(-1));
    return () => {
      cancelled = true;
    };
  }, [user._id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleting) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [deleting, onClose]);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const result = await api.deleteUser(user._id);
      onDeleted(result.deletedListings);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : t("dashboard.admin.manageUsers.deleteError"));
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-user-title"
        aria-describedby="delete-user-body"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Trash2 className="h-5 w-5" />
        </span>
        <h2 id="delete-user-title" className="mt-4 text-lg font-semibold text-zinc-900">
          {t("dashboard.admin.manageUsers.deleteTitle", { name })}
        </h2>
        <div id="delete-user-body" className="mt-2 space-y-2 text-sm text-zinc-600">
          <p>
            {count === null ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t("dashboard.admin.manageUsers.countingListings")}
              </span>
            ) : count > 0 ? (
              <span className="font-semibold text-red-700">
                {t("dashboard.admin.manageUsers.deleteListingsWarning", { count })}
              </span>
            ) : count === 0 ? (
              t("dashboard.admin.manageUsers.deleteNoListings")
            ) : (
              t("dashboard.admin.manageUsers.deleteListingsUnknown")
            )}
          </p>
          <p>{t("dashboard.admin.manageUsers.deleteBody")}</p>
        </div>

        <label className="mt-4 flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-zinc-700">
            {t("dashboard.admin.manageUsers.deleteTypeEmail", { email: user.email })}
          </span>
          <input
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={user.email}
            className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-400 focus:ring-2 focus:ring-red-100"
          />
        </label>

        {error && (
          <div className="mt-4">
            <Alert variant="error">{error}</Alert>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            {t("dashboard.admin.manageUsers.cancel")}
          </Button>
          <Button
            className="bg-red-600 hover:bg-red-700"
            onClick={handleDelete}
            disabled={!confirmed || count === null}
            loading={deleting}
          >
            {t("dashboard.admin.manageUsers.deleteConfirm")}
          </Button>
        </div>
      </div>
    </div>
  );
}
