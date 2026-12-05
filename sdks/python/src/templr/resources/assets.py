"""The ``assets`` resource: upload, list, search, describe, move and delete the images used by templates."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import JsonValue, TypeAdapter

from .._transport import ApiRequest, AsyncTransport, FileUpload, SyncTransport, path_id, query
from .._unset import UNSET, Unset
from ..models import Asset, AssetUpload, Deleted, ImageContentType, Page

_PAGE = TypeAdapter(Page[Asset])
_UPLOAD = TypeAdapter(AssetUpload)
_ASSET = TypeAdapter(Asset)
_DELETED = TypeAdapter(Deleted)


def _list(cursor: str | None, limit: int | None, folder: str | UUID | None, search: str | None) -> ApiRequest:
    folder_param = None if folder is None else str(folder)
    return ApiRequest("GET", "/api/v1/assets", query(cursor=cursor, limit=limit, folder=folder_param, search=search))


def _import(url: str, name: str | None, folder_id: str | UUID | None, description: str | None) -> ApiRequest:
    body: dict[str, JsonValue] = {"url": url}
    if name is not None:
        body["name"] = name
    if folder_id is not None:
        body["folderId"] = str(folder_id)
    if description is not None:
        body["description"] = description
    return ApiRequest("POST", "/api/v1/assets/import", json=body)


def _update(
    asset_id: str | UUID,
    description: str | Literal[Unset.UNSET] | None,
    folder_id: str | UUID | Literal[Unset.UNSET] | None,
) -> ApiRequest:
    body: dict[str, JsonValue] = {}
    if description is not UNSET:
        body["description"] = description
    if folder_id is not UNSET:
        body["folderId"] = None if folder_id is None else str(folder_id)
    return ApiRequest("PATCH", f"/api/v1/assets/{path_id(asset_id)}", json=body)


def _create_upload(content_type: ImageContentType, size_bytes: int, name: str | None) -> ApiRequest:
    body: dict[str, JsonValue] = {"contentType": content_type, "sizeBytes": size_bytes}
    if name is not None:
        body["name"] = name
    return ApiRequest("POST", "/api/v1/assets", json=body)


def _confirm(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("POST", f"/api/v1/assets/{path_id(asset_id)}/confirm")


def _file_upload(upload: AssetUpload, content: bytes, content_type: ImageContentType) -> FileUpload:
    return FileUpload(upload.upload.url, upload.upload.fields, content, content_type)


def _delete(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("DELETE", f"/api/v1/assets/{path_id(asset_id)}")


class Assets:
    """Images of the workspace.

    :meth:`upload` uploads an image in one call. It takes three steps, which can
    also be run one by one: :meth:`create_upload`, sending the file to the
    returned presigned URL, then :meth:`confirm`.
    """

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(
        self,
        *,
        cursor: str | None = None,
        limit: int | None = None,
        folder: str | UUID | None = None,
        search: str | None = None,
    ) -> Page[Asset]:
        """Lists the confirmed images, newest first. Requires a ``read`` or ``write`` API key.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
            folder: Only the images of this folder: its id, or ``"root"`` for the images outside every folder.
                Every image when omitted.
            search: Only the images whose file name or description contains this text, whatever its case
                (at most 100 characters).

        Raises:
            NotFoundError: The folder does not exist.
        """
        return self._transport.send(_list(cursor, limit, folder, search), _PAGE)

    def import_from_url(
        self,
        url: str,
        *,
        name: str | None = None,
        folder_id: str | UUID | None = None,
        description: str | None = None,
    ) -> Asset:
        """Uploads an image from a public URL. Requires a ``write`` API key.

        The server downloads it (PNG, JPEG, GIF or WebP, at most 5 MiB) and stores it with its size in pixels
        and a preview.

        Args:
            url: The public ``http`` or ``https`` URL of the image.
            name: The file name (at most 255 characters); the last segment of the URL's path by default.
            folder_id: The folder to store it in; the root when omitted.
            description: What the image shows, used as its alt text (at most 500 characters).

        Raises:
            BadRequestError: The URL is refused (e.g. a private address) or is not such an image.
            NotFoundError: The folder does not exist.
        """
        return self._transport.send(_import(url, name, folder_id, description), _ASSET)

    def update(
        self,
        asset_id: str | UUID,
        *,
        description: str | Literal[Unset.UNSET] | None = UNSET,
        folder_id: str | UUID | Literal[Unset.UNSET] | None = UNSET,
    ) -> Asset:
        """Changes the description of an image, moves it to another folder, or both. Requires a ``write`` API key.

        Args:
            asset_id: The image.
            description: What the image shows, used as its alt text; ``None`` or an empty text clears it.
                Omit it to keep it.
            folder_id: The folder to move it to; ``None`` moves it to the root. Omit it to keep it.

        Raises:
            NotFoundError: The image or the folder does not exist.
        """
        return self._transport.send(_update(asset_id, description, folder_id), _ASSET)

    def upload(self, content: bytes, *, content_type: ImageContentType, name: str | None = None) -> Asset:
        """Uploads an image: starts the upload, sends the file to the bucket and confirms it.

        Requires a ``write`` API key.

        Args:
            content: The bytes of the image (at most 5 MiB).
            content_type: The image type.
            name: The file name shown in the workspace audit log, e.g. ``logo.png``.

        Returns:
            The confirmed image, with its public URL.

        Raises:
            PayloadTooLargeError: The file is larger than 5 MiB.
            UploadError: The storage bucket rejected the file.
        """
        upload = self.create_upload(content_type=content_type, size_bytes=len(content), name=name)
        self._transport.upload(_file_upload(upload, content, content_type))
        return self.confirm(upload.asset_id)

    def create_upload(self, *, content_type: ImageContentType, size_bytes: int, name: str | None = None) -> AssetUpload:
        """Starts an image upload. Requires a ``write`` API key.

        Send ``upload.upload.fields``, then the file as the last field, as
        ``multipart/form-data`` to ``upload.upload.url`` before ``upload.expires_at``;
        then call :meth:`confirm`.

        Args:
            content_type: The image type.
            size_bytes: The exact size of the file, in bytes (at most 5 MiB).
            name: The file name shown in the workspace audit log (at most 255 characters).
        """
        return self._transport.send(_create_upload(content_type, size_bytes, name), _UPLOAD)

    def confirm(self, asset_id: str | UUID) -> Asset:
        """Confirms an upload once the file is uploaded. Confirming twice is harmless. Requires a ``write`` API key.

        Raises:
            ConflictError: The file is not uploaded yet (``upload_missing``).
            NotFoundError: The upload does not exist.
        """
        return self._transport.send(_confirm(asset_id), _ASSET)

    def delete(self, asset_id: str | UUID) -> Deleted:
        """Deletes an image. Templates that use it will show a broken image. Requires a ``write`` API key.

        Raises:
            NotFoundError: The image does not exist.
        """
        return self._transport.send(_delete(asset_id), _DELETED)


class AsyncAssets:
    """Images of the workspace, for :class:`~templr.AsyncTemplr`; see :class:`Assets`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(
        self,
        *,
        cursor: str | None = None,
        limit: int | None = None,
        folder: str | UUID | None = None,
        search: str | None = None,
    ) -> Page[Asset]:
        """Lists the confirmed images; see :meth:`Assets.list`."""
        return await self._transport.send(_list(cursor, limit, folder, search), _PAGE)

    async def import_from_url(
        self,
        url: str,
        *,
        name: str | None = None,
        folder_id: str | UUID | None = None,
        description: str | None = None,
    ) -> Asset:
        """Uploads an image from a public URL; see :meth:`Assets.import_from_url`."""
        return await self._transport.send(_import(url, name, folder_id, description), _ASSET)

    async def update(
        self,
        asset_id: str | UUID,
        *,
        description: str | Literal[Unset.UNSET] | None = UNSET,
        folder_id: str | UUID | Literal[Unset.UNSET] | None = UNSET,
    ) -> Asset:
        """Changes the description and the folder of an image; see :meth:`Assets.update`."""
        return await self._transport.send(_update(asset_id, description, folder_id), _ASSET)

    async def upload(self, content: bytes, *, content_type: ImageContentType, name: str | None = None) -> Asset:
        """Uploads an image in one call; see :meth:`Assets.upload`."""
        upload = await self.create_upload(content_type=content_type, size_bytes=len(content), name=name)
        await self._transport.upload(_file_upload(upload, content, content_type))
        return await self.confirm(upload.asset_id)

    async def create_upload(
        self, *, content_type: ImageContentType, size_bytes: int, name: str | None = None
    ) -> AssetUpload:
        """Starts an image upload; see :meth:`Assets.create_upload`."""
        return await self._transport.send(_create_upload(content_type, size_bytes, name), _UPLOAD)

    async def confirm(self, asset_id: str | UUID) -> Asset:
        """Confirms an upload; see :meth:`Assets.confirm`."""
        return await self._transport.send(_confirm(asset_id), _ASSET)

    async def delete(self, asset_id: str | UUID) -> Deleted:
        """Deletes an image; see :meth:`Assets.delete`."""
        return await self._transport.send(_delete(asset_id), _DELETED)
